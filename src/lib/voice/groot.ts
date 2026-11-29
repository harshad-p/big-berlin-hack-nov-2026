import { z } from "zod";
import type { Message } from "../support/types";

type Sound = { text: string; padding: number; pitch: readonly number[]; gain: number; emphasis: readonly number[] };
// Application-owned conventions. Resampling changes pitch AND duration; these
// are not Gradium API parameters or a claim of independent time stretching.
export const grootPatterns = {
  question: { text: "I am Groot?", padding: 0.4, pitch: [0.8, 0.82, 1.05, 1.65], gain: 0.85, emphasis: [0.7, 0.75, 0.9, 1] },
  instruction: { text: "I am Groot.", padding: -0.3, pitch: [1.08, 1.02, 0.8, 0.65], gain: 0.95, emphasis: [0.75, 0.85, 1, 0.85] },
  reassurance: { text: "I... am Groot.", padding: 2.4, pitch: [0.76, 0.72, 0.7, 0.68], gain: 0.55, emphasis: [0.7, 0.8, 1, 0.6] },
  success: { text: "I am Groot!", padding: -1.4, pitch: [1.05, 1.6, 1.12, 1.5], gain: 1, emphasis: [0.8, 1, 0.7, 1] },
  farewell: { text: "I... am Groot.", padding: 1.5, pitch: [1.15, 0.95, 0.7, 0.5], gain: 0.75, emphasis: [1, 0.9, 0.65, 0.35] },
  welcome: { text: "I am Groot!", padding: -0.3, pitch: [0.9, 1.3, 1.3, 1.02], gain: 0.9, emphasis: [0.7, 1, 0.9, 0.75] },
  uncertain: { text: "I... am Groot?", padding: 1.2, pitch: [1.05, 0.72, 0.85, 1.3], gain: 0.65, emphasis: [0.85, 0.5, 0.7, 0.9] },
} as const satisfies Record<string, Sound>;
export type GrootPattern = keyof typeof grootPatterns;

// Only bounded acoustic data can cross from the meaning model into playback.
export const grootExpressionSchema = z.strictObject({
  emotion: z.enum(["curiosity", "confidence", "empathy", "joy", "farewell", "warmth", "uncertainty"]),
  pitch: z.array(z.number().min(0.55).max(1.65)).length(4),
  emphasis: z.array(z.number().min(0.3).max(1)).length(4),
  padding: z.number().min(-1.5).max(2.5),
  gain: z.number().min(0.45).max(1),
});
export type GrootExpression = z.infer<typeof grootExpressionSchema>;
export type GrootExpressionInput = { response: string; context: { role: "guest" | "assistant"; text: string }[] };
export function grootSound(expression: GrootExpression): Sound {
  const value = grootExpressionSchema.parse(expression);
  const templates = { curiosity: "question", confidence: "instruction", empathy: "reassurance", joy: "success", farewell: "farewell", warmth: "welcome", uncertainty: "uncertain" } as const;
  return { ...grootPatterns[templates[value.emotion]], ...value };
}

export function grootPattern(message: Message): GrootPattern | null {
  if (message.reply?.kind === "urgent") return null;
  if ((!message.reply || message.reply.kind === "question") && /^(?:hi|hello|hey|welcome)\b/i.test(message.text.trim())) return "welcome";
  switch (message.reply?.kind) {
    case "question": case "resolution_check": return "question";
    case "instruction": return "instruction";
    case "resolved": return "success";
    case "farewell": return "farewell";
    case "handover": return "reassurance";
    case "fallback": return "uncertain";
    default: return "reassurance";
  }
}
function curve(points: readonly number[], progress: number): number {
  const at = Math.max(0, Math.min(1, progress)) * (points.length - 1);
  const index = Math.min(Math.floor(at), points.length - 2);
  return points[index] + (points[index + 1] - points[index]) * (at - index);
}

/** Short mono signed-16 PCM only. Full buffering is limited to Groot mode. */
export function shapeGrootAudio(bytes: ArrayBuffer, pattern: GrootPattern | GrootExpression): Uint8Array<ArrayBuffer> {
  if (!bytes.byteLength || bytes.byteLength % 2 || bytes.byteLength > 48000 * 2 * 15) throw new Error("Invalid Groot audio");
  const spec = typeof pattern === "string" ? grootPatterns[pattern] : grootSound(pattern);
  const input = new DataView(bytes);
  const count = bytes.byteLength / 2;
  // Find audible speech, so a long TTS lead-in/tail cannot consume the pitch
  // gesture. Retain 20 ms of context; output normalization below is bounded.
  let peak = 0;
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(input.getInt16(i * 2, true)));
  if (peak < 16) throw new Error("Silent Groot audio");
  const threshold = Math.max(16, peak * 0.025);
  let first = 0; let last = count - 1;
  while (first < last && Math.abs(input.getInt16(first * 2, true)) < threshold) first++;
  while (last > first && Math.abs(input.getInt16(last * 2, true)) < threshold) last--;
  const start = Math.max(0, first - 960);
  const end = Math.min(count, last + 961);
  const span = end - start;
  const output: number[] = [];
  for (let position = start; position < end; ) {
    const index = Math.floor(position);
    const fraction = position - index;
    const progress = (position - start) / span;
    const sample = input.getInt16(index * 2, true) * (1 - fraction)
      + input.getInt16(Math.min(index + 1, count - 1) * 2, true) * fraction;
    const fade = Math.max(0, Math.min(1, (position - start) / 240, (end - 1 - position) / 240));
    output.push(Math.round(sample * spec.gain * curve(spec.emphasis, progress) * fade));
    position += curve(spec.pitch, progress);
  }
  // Gradium's deep voice can be quiet even before expressive attenuation.
  // Bring voiced RMS toward -19 dBFS, retaining the profile's relative gain,
  // with a -2 dBFS peak ceiling and at most 6x gain (never boost near-silence).
  let squareSum = 0; let activeCount = 0; let outputPeak = 0;
  for (const sample of output) {
    outputPeak = Math.max(outputPeak, Math.abs(sample));
    if (Math.abs(sample) >= threshold * spec.gain) { squareSum += sample * sample; activeCount++; }
  }
  const rms = activeCount ? Math.sqrt(squareSum / activeCount) : 0;
  const boost = rms > 16 && outputPeak > 0
    ? Math.min(6, Math.max(1, 3677 * spec.gain / rms), 26028 / outputPeak) : 1;
  const result = new Uint8Array(output.length * 2);
  const view = new DataView(result.buffer);
  output.forEach((sample, i) => view.setInt16(i * 2, Math.round(sample * boost), true));
  return result;
}
