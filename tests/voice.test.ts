import { beforeEach, describe, expect, it, vi } from "vitest";
import { Transcript, VoiceClient } from "../src/lib/voice/client";

class Socket {
  static OPEN = 1;
  static instances: Socket[] = [];
  readyState = 1; bufferedAmount = 0;
  onopen?: () => void; onmessage?: (event: { data: string }) => void; onclose?: () => void; onerror?: () => void;
  send = vi.fn(); close = vi.fn();
  constructor(public url: string) { Socket.instances.push(this); }
  message(value: object) { this.onmessage?.({ data: JSON.stringify(value) }); }
}
const track = { stop: vi.fn() };
const port = { onmessage: undefined as undefined | ((event: { data: ArrayBuffer | string }) => void), postMessage: vi.fn() };
const disconnect = vi.fn();
const context = { sampleRate: 24000, resume: vi.fn().mockResolvedValue(undefined), close: vi.fn().mockResolvedValue(undefined), audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) }, createMediaStreamSource: () => ({ connect: vi.fn(), disconnect }), destination: {} };
function events() { return { state: vi.fn(), transcript: vi.fn(), error: vi.fn(), warning: vi.fn(), final: vi.fn() }; }
function socket() { return Socket.instances.at(-1)!; }
beforeEach(() => {
  Socket.instances = []; vi.clearAllMocks();
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal("AudioContext", class { constructor() { return context; } });
  vi.stubGlobal("AudioWorkletNode", class { port = port; connect = vi.fn(); disconnect = disconnect; });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track] }) } });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ token: "single-use" })));
});

describe("Gradium microphone lifecycle", () => {
  it("uses Gradium VAD only after words arrive and finalizes a turn once", async () => {
    const callbacks = events(); const client = new VoiceClient(callbacks);
    await client.start(); socket().message({ type: "ready" });
    const pause = { type: "step", vad: [{ horizon_s: 2, inactivity_prob: 0.9 }] };
    socket().message(pause);
    expect(port.postMessage).not.toHaveBeenCalled();
    socket().message({ type: "text", start_s: 0, text: "Wi-Fi failed" });
    socket().message({ type: "step", vad: [{ horizon_s: 2, inactivity_prob: 0.2 }] });
    expect(port.postMessage).not.toHaveBeenCalled();
    socket().message(pause); socket().message(pause);
    expect(port.postMessage).toHaveBeenCalledOnce();
    port.onmessage?.({ data: "flushed" });
    socket().message({ type: "end_of_stream" }); socket().message({ type: "end_of_stream" });
    expect(callbacks.final).toHaveBeenCalledExactlyOnceWith("Wi-Fi failed");
  });
  it("bounds a stalled provider setup and finalization", async () => {
    vi.useFakeTimers();
    try {
      const callbacks = events(); const client = new VoiceClient(callbacks);
      await client.start();
      await vi.advanceTimersByTimeAsync(20_000);
      expect(track.stop).toHaveBeenCalledOnce();
      expect(callbacks.error).toHaveBeenCalledOnce();
      await client.start(); socket().message({ type: "ready" }); client.finish();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(callbacks.error).toHaveBeenLastCalledWith("Voice stopped. Check your transcript before sending.");
      expect(track.stop).toHaveBeenCalledTimes(2);
    } finally { vi.useRealTimers(); }
  });
  it("deduplicates segments by timestamp without dropping repeated spoken words and finalizes once", () => {
    const transcript = new Transcript();
    transcript.text({ start_s: 0, text: "yes" });
    transcript.text({ start_s: 0, text: "yes" });
    transcript.text({ start_s: 1, text: "yes" });
    expect(transcript.finish()).toBe("yes yes");
    expect(transcript.finish()).toBeUndefined();
    expect(transcript.text({ start_s: 2, text: "late" })).toBeUndefined();
  });
  it("waits for ready, finalizes residual audio before EOS, and keeps final transcript", async () => {
    const callbacks = events(); const client = new VoiceClient(callbacks);
    await client.start(); socket().onopen?.();
    expect(JSON.parse(socket().send.mock.calls[0][0])).toMatchObject({ input_format: "pcm_24000" });
    socket().message({ type: "ready" });
    expect(callbacks.state).toHaveBeenLastCalledWith("listening");
    socket().message({ type: "text", start_s: 0, text: "Wi-Fi failed" });
    client.finish(); client.finish();
    expect(port.postMessage).toHaveBeenCalledOnce();
    port.onmessage?.({ data: new ArrayBuffer(4) }); port.onmessage?.({ data: "flushed" });
    expect(JSON.parse(socket().send.mock.calls.at(-1)![0])).toEqual({ type: "end_of_stream" });
    expect(track.stop).toHaveBeenCalledOnce();
    socket().message({ type: "text", start_s: 1, text: "again" });
    socket().message({ type: "end_of_stream" });
    expect(callbacks.transcript).toHaveBeenLastCalledWith("Wi-Fi failed again");
    expect(callbacks.state).toHaveBeenLastCalledWith("idle");
    expect(callbacks.error).not.toHaveBeenCalled();
  });
  it("cancels capture and ignores late stream events when switching to text", async () => {
    const callbacks = events(); const client = new VoiceClient(callbacks);
    await client.start(); socket().message({ type: "ready" });
    client.stop();
    socket().message({ type: "text", start_s: 0, text: "late" });
    expect(track.stop).toHaveBeenCalledOnce(); expect(socket().close).toHaveBeenCalledOnce();
    expect(callbacks.transcript).not.toHaveBeenCalled();
  });
  it("releases a microphone granted after cancellation", async () => {
    let grant!: (stream: MediaStream) => void;
    vi.mocked(navigator.mediaDevices.getUserMedia).mockImplementationOnce(() => new Promise((resolve) => { grant = resolve; }));
    const client = new VoiceClient(events()); const starting = client.start(); client.stop();
    grant({ getTracks: () => [track] } as unknown as MediaStream); await starting;
    expect(track.stop).toHaveBeenCalledOnce(); expect(fetch).not.toHaveBeenCalled();
  });
  it("handles denied permission and provider stream errors without raw details", async () => {
    const callbacks = events(); const client = new VoiceClient(callbacks);
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValueOnce(new DOMException("private", "NotAllowedError"));
    await client.start();
    expect(callbacks.error).toHaveBeenLastCalledWith("Microphone access is off. You can keep typing.");
    await client.start(); socket().message({ type: "ready" });
    socket().message({ type: "error", message: "secret provider detail" });
    expect(callbacks.error).toHaveBeenLastCalledWith("Voice isn’t available. You can keep typing.");
    expect(track.stop).toHaveBeenCalledOnce();
  });
  it("stops a disconnected stream while retaining its last transcript", async () => {
    const callbacks = events(); const client = new VoiceClient(callbacks);
    await client.start(); socket().message({ type: "ready" });
    socket().message({ type: "text", start_s: 0, text: "No light" }); socket().onclose?.();
    expect(callbacks.transcript).toHaveBeenLastCalledWith("No light");
    expect(callbacks.error).toHaveBeenCalled(); expect(track.stop).toHaveBeenCalledOnce();
  });
});

describe("speech playback cancellation", () => {
  it("plays PCM as it arrives and keeps capture stopped until queued audio finishes", async () => {
    const playback = { play: vi.fn(), stop: vi.fn(), playStream: vi.fn(async (_stream: ReadableStream<Uint8Array>, _rate: number, started: () => void, _ended: () => void) => { void _ended; started(); return true; }) };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array([0, 64]), { headers: { "content-type": "audio/pcm", "x-audio-sample-rate": "48000" } })));
    const callbacks = events(); const client = new VoiceClient(callbacks, playback);
    await client.speak("reply-id");
    expect(playback.play).not.toHaveBeenCalled(); expect(playback.playStream).toHaveBeenCalledOnce();
    expect(callbacks.state).toHaveBeenLastCalledWith("speaking");
    playback.playStream.mock.calls[0][3]();
    expect(callbacks.state).toHaveBeenLastCalledWith("idle");
  });
  it("plays through the already unlocked output and interrupts it", async () => {
    const playback = { play: vi.fn().mockResolvedValue(true), stop: vi.fn() };
    vi.mocked(fetch).mockResolvedValueOnce(new Response("audio"));
    const callbacks = events(); const client = new VoiceClient(callbacks, playback);
    await client.speak("reply-id");
    expect(callbacks.state).toHaveBeenLastCalledWith("speaking");
    expect(playback.play).toHaveBeenCalledOnce();
    client.stop(); expect(playback.stop).toHaveBeenCalledTimes(2);
  });
  it("aborts pending synthesis and never plays a late response", async () => {
    let resolve!: (response: Response) => void;
    vi.mocked(fetch).mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    const playback = { play: vi.fn(), stop: vi.fn() };
    const client = new VoiceClient(events(), playback); const speaking = client.speak("reply-id");
    const signal = vi.mocked(fetch).mock.calls[0][1]!.signal!;
    client.stop(); resolve(new Response("late")); await speaking;
    expect(signal.aborted).toBe(true); expect(playback.play).not.toHaveBeenCalled();
  });
  it.each(["http", "playback"])("treats %s output failure as recoverable so listening can continue", async (failure) => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("audio", { status: failure === "http" ? 503 : 200 }));
    const playback = { play: vi.fn().mockRejectedValue(new Error("blocked")), stop: vi.fn() };
    const callbacks = events(); await new VoiceClient(callbacks, playback).speak("reply-id");
    expect(callbacks.state).toHaveBeenLastCalledWith("idle");
    expect(callbacks.warning).toHaveBeenCalledWith("Sound is unavailable. You can read the reply above.");
    expect(callbacks.error).not.toHaveBeenCalled();
  });
});
