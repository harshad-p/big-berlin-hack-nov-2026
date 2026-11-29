import { describe, expect, it, vi } from "vitest";
import { ReplyAudio } from "../src/lib/voice/playback";

function harness() {
  const source = { buffer: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null as null | (() => void) };
  const context = { state: "suspended", suspend: vi.fn(async () => { context.state = "suspended"; }), resume: vi.fn(async () => { context.state = "running"; }), decodeAudioData: vi.fn().mockResolvedValue({}), createBufferSource: vi.fn(() => source), destination: {} };
  const create = vi.fn();
  vi.stubGlobal("AudioContext", class { constructor() { create(); return context; } });
  return { audio: new ReplyAudio(), context, source, create };
}
describe("gesture-unlocked reply audio", () => {
  it("resumes from the initial gesture and reuses the context for delayed replies", async () => {
    const { audio, context, source, create } = harness();
    const unlocking = audio.unlock();
    expect(context.resume).toHaveBeenCalledOnce(); // Called before the first await.
    expect(await unlocking).toBe(true);
    const ended = vi.fn(); await audio.play(new ArrayBuffer(8), ended);
    expect(context.suspend).toHaveBeenCalledOnce();
    expect(context.resume).toHaveBeenCalledTimes(2);
    expect(source.start).toHaveBeenCalledOnce(); source.onended?.();
    expect(ended).toHaveBeenCalledOnce();
    await audio.play(new ArrayBuffer(8), ended);
    expect(create).toHaveBeenCalledOnce();
  });
  it("does not start decoded audio after interruption", async () => {
    const { audio, context, source } = harness(); await audio.unlock();
    let decode!: (buffer: object) => void;
    context.decodeAudioData.mockImplementationOnce(() => new Promise((resolve) => { decode = resolve; }));
    const playing = audio.play(new ArrayBuffer(8), vi.fn());
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledOnce());
    audio.stop(); decode({}); expect(await playing).toBe(false);
    expect(source.start).not.toHaveBeenCalled();
  });
  it("discards a reply interrupted while Safari output is being re-armed", async () => {
    const { audio, context, source } = harness(); await audio.unlock();
    let suspended!: () => void;
    context.suspend.mockImplementationOnce(() => new Promise<void>((resolve) => { suspended = resolve; }));
    const playing = audio.play(new ArrayBuffer(8), vi.fn());
    audio.stop(); suspended();
    expect(await playing).toBe(false);
    expect(context.resume).toHaveBeenCalledOnce();
    expect(source.start).not.toHaveBeenCalled();
  });
  it("stops active playback without firing the completion callback", async () => {
    const { audio, source } = harness(); await audio.unlock();
    const ended = vi.fn(); await audio.play(new ArrayBuffer(8), ended);
    audio.stop(); expect(source.stop).toHaveBeenCalledOnce();
    expect(source.onended).toBeNull(); expect(ended).not.toHaveBeenCalled();
  });
  it("fails promptly if audio was never unlocked, instead of hanging on resume", async () => {
    const { audio, context } = harness();
    await expect(audio.play(new ArrayBuffer(8), vi.fn())).rejects.toThrow("activation");
    expect(context.resume).not.toHaveBeenCalled();
  });
});

describe("streaming approved PCM replies", () => {
  function streamingHarness() {
    const sources: { buffer: unknown; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended: null | (() => void) }[] = [];
    const samples: Float32Array[] = [];
    const context = {
      state: "running", currentTime: 10, destination: {}, suspend: vi.fn(), resume: vi.fn(),
      createBuffer: vi.fn((_channels: number, frames: number, rate: number) => {
        const values = new Float32Array(frames); samples.push(values);
        return { duration: frames / rate, getChannelData: () => values };
      }),
      createBufferSource: () => {
        const source = { buffer: null as unknown, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null as null | (() => void) };
        sources.push(source); return source;
      },
    };
    vi.stubGlobal("AudioContext", class { constructor() { return context; } });
    return { audio: new ReplyAudio(), sources, samples };
  }
  it("starts before EOF, preserves split samples and waits for queued audio before listening", async () => {
    const { audio, sources, samples } = streamingHarness(); await audio.unlock();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({ start(value) { controller = value; } });
    const started = vi.fn(); const ended = vi.fn();
    const playing = audio.playStream(stream, 48000, started, ended);
    controller.enqueue(new Uint8Array([0, 128, 0]));
    await vi.waitFor(() => expect(started).toHaveBeenCalledOnce());
    expect(samples[0][0]).toBe(-1);
    sources[0].onended?.(); expect(ended).not.toHaveBeenCalled();
    controller.enqueue(new Uint8Array([64])); controller.close();
    expect(await playing).toBe(true);
    expect(samples[1][0]).toBe(0.5);
    expect(sources[1].start.mock.calls[0][0]).toBeGreaterThan(sources[0].start.mock.calls[0][0]);
    expect(ended).not.toHaveBeenCalled(); sources[1].onended?.();
    expect(ended).toHaveBeenCalledOnce();
  });
  it("cancels incoming audio and all scheduled chunks on interruption without completion", async () => {
    const { audio, sources } = streamingHarness(); await audio.unlock();
    const cancel = vi.fn(); const ended = vi.fn();
    const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array([0, 64])); }, cancel });
    const playing = audio.playStream(stream, 48000, vi.fn(), ended);
    await vi.waitFor(() => expect(sources).toHaveLength(1));
    audio.stop(); expect(await playing).toBe(false);
    expect(cancel).toHaveBeenCalledOnce(); expect(sources[0].stop).toHaveBeenCalledOnce();
    expect(sources[0].onended).toBeNull(); expect(ended).not.toHaveBeenCalled();
  });
  it("rejects empty/truncated PCM and cancels queued output", async () => {
    const { audio, sources } = streamingHarness(); await audio.unlock();
    const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array([0, 64, 1])); controller.close(); } });
    await expect(audio.playStream(stream, 48000, vi.fn(), vi.fn())).rejects.toThrow("Incomplete audio");
    expect(sources[0].stop).toHaveBeenCalledOnce();
  });
});
