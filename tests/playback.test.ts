import { describe, expect, it, vi } from "vitest";
import { ReplyAudio } from "../src/lib/voice/playback";

function harness() {
  const source = { buffer: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null as null | (() => void) };
  const context = { state: "suspended", resume: vi.fn(async () => { context.state = "running"; }), decodeAudioData: vi.fn().mockResolvedValue({}), createBufferSource: vi.fn(() => source), destination: {} };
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
    audio.stop(); decode({}); expect(await playing).toBe(false);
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
