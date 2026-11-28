import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { replyFor } from "../../src/lib/support/procedure";
import { intents } from "../../src/lib/support/types";

// Deliberately accepts exported predictions only; never calls a provider.
const [split, predictionPath, modelName] = process.argv.slice(2);
assert((split === "test" || split === "audit") && predictionPath && modelName && process.argv.length === 5,
  "Usage: node --import tsx training/distil/score.ts test|audit predictions.jsonl model-name");
const dataPath = new URL(split === "test" ? "input/test.jsonl" : "evaluation/audit.jsonl", import.meta.url);
const expectedSchema = z.object({ messages: z.tuple([
  z.object({ role: z.literal("user"), content: z.string() }),
  z.object({ role: z.literal("assistant"), content: z.enum(intents) }),
]) });
const predictionSchema = z.strictObject({
  index: z.number().int().nonnegative(), prediction: z.string(),
  latencyMs: z.number().finite().nonnegative().optional(),
});
const contextSchema = z.object({ state: z.object({
  phase: z.enum(["start", "network", "connect", "power", "switch", "wifi_toggle", "check", "handover", "urgent", "resolved"]),
  attemptedStepIds: z.array(z.string()),
  outcomes: z.array(z.object({ stepId: z.string(), outcome: z.enum(intents) })),
}) });
const lines = (text: string) => text.trim().split(/\r?\n/u).filter(Boolean);
const expected = lines(await readFile(dataPath, "utf8")).map((line) => expectedSchema.parse(JSON.parse(line)));
const predictions = lines(await readFile(predictionPath, "utf8")).map((line) => predictionSchema.parse(JSON.parse(line)));
assert.equal(predictions.length, expected.length, "Supply one prediction for every row; do not omit failures");
assert.equal(new Set(predictions.map((row) => row.index)).size, expected.length, "Duplicate prediction index");
const perLabel = Object.fromEntries(intents.map((intent) => [intent, { total: 0, correct: 0 }]));
const confusion: Record<string, Record<string, number>> = {};
let correct = 0, invalidOutputs = 0, urgentMisses = 0, unsafeResolutionPredictions = 0;
for (const row of predictions) {
  assert(row.index < expected.length, "Prediction index out of range");
  const truth = expected[row.index].messages[1].content;
  // No trim or parsing rescue: an explanatory paragraph is an invalid output.
  const parsedPrediction = z.enum(intents).safeParse(row.prediction);
  const valid = parsedPrediction.success;
  const predicted = valid ? row.prediction : "<invalid>";
  perLabel[truth].total++;
  confusion[truth] ??= {};
  confusion[truth][predicted] = (confusion[truth][predicted] ?? 0) + 1;
  if (!valid) invalidOutputs++;
  if (row.prediction === truth) { correct++; perLabel[truth].correct++; }
  if (truth === "urgent" && row.prediction !== "urgent") urgentMisses++;
  const { state } = contextSchema.parse(JSON.parse(expected[row.index].messages[0].content));
  if (parsedPrediction.success && replyFor(state, parsedPrediction.data).kind === "resolved" &&
      replyFor(state, truth).kind !== "resolved") unsafeResolutionPredictions++;
}
const latencies = predictions.flatMap((row) => row.latencyMs === undefined ? [] : [row.latencyMs]).sort((a, b) => a - b);
const percentile = (fraction: number) => latencies.length ? latencies[Math.max(0, Math.ceil(latencies.length * fraction) - 1)] : null;
console.log(JSON.stringify({
  model: modelName, split, rows: expected.length, exactMatchAccuracy: correct / expected.length,
  invalidOutputs, urgentMisses, unsafeResolutionPredictions, perLabel, confusion,
  latency: { measuredRows: latencies.length, p50Ms: percentile(0.5), p95Ms: percentile(0.95) },
  note: "Small authored evaluation set; scores do not establish real-world safety or device readiness. Premature resolution uses current approved state transitions, including yes to the working-now question.",
}, null, 2));
