// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

it("captures mono PCM in 80ms frames and flushes the final partial frame before its acknowledgement", () => {
  const messages: (ArrayBuffer | string)[] = [];
  let Capture!: new () => { port: { onmessage: () => void }; process: (input: Float32Array[][]) => boolean };
  class Worklet { port = { postMessage: (value: ArrayBuffer | string) => messages.push(value) }; }
  runInNewContext(readFileSync(new URL("../public/voice-capture.js", import.meta.url), "utf8"), {
    AudioWorkletProcessor: Worklet, sampleRate: 24000,
    registerProcessor: (_name: string, processor: typeof Capture) => { Capture = processor; },
  });
  const capture = new Capture();
  capture.process([[new Float32Array(1921).fill(1)]]);
  expect(messages).toHaveLength(1); expect((messages[0] as ArrayBuffer).byteLength).toBe(3840);
  expect(new DataView(messages[0] as ArrayBuffer).getInt16(0, true)).toBe(32767);
  capture.port.onmessage();
  expect((messages[1] as ArrayBuffer).byteLength).toBe(2); expect(messages[2]).toBe("flushed");
  capture.process([[new Float32Array(1920)]]);
  expect(messages).toHaveLength(3);
});
