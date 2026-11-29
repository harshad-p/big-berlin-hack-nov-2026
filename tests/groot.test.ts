import { describe, it, expect } from "vitest";
import { grootPattern, grootPatterns, shapeGrootAudio } from "../src/lib/voice/groot";
import type { Message, SupportReply } from "../src/lib/support/types";
function message(kind?: SupportReply["kind"]): Message {
  return { id: "reply", role: "assistant", text: "Approved answer", ...(kind ? { reply: { kind, message: "Approved answer", sourceIds: [], quickReplies: [] } } : {}) };
}
describe("Groot meaning and audio", () => {
  it("maps validated reply kinds rather than untrusted text to stable meanings", () => {
    expect(grootPattern(message("question"))).toBe("question");
    expect(grootPattern(message("resolution_check"))).toBe("question");
    expect(grootPattern(message("instruction"))).toBe("instruction");
    expect(grootPattern(message("resolved"))).toBe("success");
    expect(grootPattern(message("handover"))).toBe("reassurance");
    expect(grootPattern(message("fallback"))).toBe("uncertain");
    expect(grootPattern({ ...message(), text: "Hello! How can I help?" })).toBe("welcome");
    expect(grootPattern(message("farewell"))).toBe("farewell");
    expect(grootPattern(message("urgent"))).toBeNull();
    expect(grootPattern(message())).toBe("reassurance");
  });
  it("produces distinct deterministic contours/durations without clipping", () => {
    const pcm = new ArrayBuffer(9600);
    const view = new DataView(pcm);
    for (let i = 0; i < 4800; i++) view.setInt16(i * 2, Math.round(30000 * Math.sin(i / 10)), true);
    const outputs = Object.keys(grootPatterns).map(key => shapeGrootAudio(pcm, key as keyof typeof grootPatterns));
    expect(new Set(outputs.map(x => x.byteLength)).size).toBe(Object.keys(grootPatterns).length);
    expect(outputs[0]).toEqual(shapeGrootAudio(pcm, "question"));
    for (const output of outputs) {
      expect(output.byteLength % 2).toBe(0);
      const data = new DataView(output.buffer);
      for (let i = 0; i < output.byteLength; i += 2) expect(Math.abs(data.getInt16(i, true))).toBeLessThanOrEqual(30000);
    }
    expect(new Set(outputs.map(x => Buffer.from(x).toString("base64"))).size).toBe(Object.keys(grootPatterns).length);
  });
  it("rejects empty, incomplete, or excessive PCM", () => {
    expect(() => shapeGrootAudio(new ArrayBuffer(9600), "question")).toThrow("Silent Groot audio");
    for (const count of [0, 3, 48000 * 2 * 15 + 2]) expect(() => shapeGrootAudio(new ArrayBuffer(count), "question")).toThrow();
  });
});

it("makes question and instruction pitch directions audibly large on voiced input", () => {
  const pcm = new ArrayBuffer(96000 * 2);
  const data = new DataView(pcm);
  // Leading/trailing silence must not swallow the expressive contour.
  for (let i = 12000; i < 84000; i++) data.setInt16(i * 2, Math.round(20000 * Math.sin(i * 2 * Math.PI * 180 / 48000)), true);
  function frequency(bytes: Uint8Array, fraction: number) {
    const view = new DataView(bytes.buffer);
    const count = bytes.length / 2;
    const start = Math.floor(count * fraction); const width = 4800;
    let crossings = 0;
    for (let i = start + 1; i < Math.min(start + width, count); i++) {
      if (view.getInt16((i - 1) * 2, true) < 0 && view.getInt16(i * 2, true) >= 0) crossings++;
    }
    return crossings * 48000 / width;
  }
  const question = shapeGrootAudio(pcm, "question");
  const instruction = shapeGrootAudio(pcm, "instruction");
  expect(frequency(question, 0.8) / frequency(question, 0.1)).toBeGreaterThan(1.5);
  expect(frequency(instruction, 0.8) / frequency(instruction, 0.1)).toBeLessThan(0.8);
  const calm = shapeGrootAudio(pcm, "reassurance");
  const happy = shapeGrootAudio(pcm, "success");
  expect(calm.length / happy.length).toBeGreaterThan(1.5);
});

it("uses per-response acoustic nuance even within the same emotion and rejects unsafe controls", async () => {
  const { grootExpressionSchema, grootSound } = await import("../src/lib/voice/groot");
  const gentle = { emotion: "curiosity" as const, pitch: [0.9, 0.85, 1, 1.2], emphasis: [0.7, 0.8, 0.9, 1], padding: 1, gain: 0.65 };
  const eager = { ...gentle, pitch: [1, 1.1, 1.4, 1.6], padding: -1, gain: 0.95 };
  const pcm = new ArrayBuffer(9600); const data = new DataView(pcm);
  for (let i = 0; i < 4800; i++) data.setInt16(i * 2, Math.round(20000 * Math.sin(i / 10)), true);
  expect(grootSound(gentle).text).toBe("I am Groot?");
  expect(shapeGrootAudio(pcm, gentle)).not.toEqual(shapeGrootAudio(pcm, eager));
  for (const change of [{ gain: 2 }, { pitch: [0, 1, 1, 1] }, { padding: -100 }, { emphasis: [1, 1] }, { emotion: "attack" }, { text: "Injected words" }]) {
    expect(grootExpressionSchema.safeParse({ ...gentle, ...change }).success).toBe(false);
  }
});

it("raises quiet voiced output while preserving emotion level and limiting peaks", () => {
  const pcm = new ArrayBuffer(96000);
  const data = new DataView(pcm);
  for (let i = 0; i < 48000; i++) data.setInt16(i * 2, Math.round(3000 * Math.sin(i * Math.PI / 100)), true);
  const shaped = shapeGrootAudio(pcm, "success");
  const view = new DataView(shaped.buffer);
  let peak = 0; let sum = 0;
  for (let i = 0; i < shaped.length; i += 2) { const value = view.getInt16(i, true); peak = Math.max(peak, Math.abs(value)); sum += value * value; }
  expect(Math.sqrt(sum / (shaped.length / 2))).toBeGreaterThan(2800);
  expect(peak).toBeLessThanOrEqual(26029);
});
