import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { intents, inspectRow, normalize, stable, type Context, type DataRow } from "./contract";

const [directory] = process.argv.slice(2);
assert(directory && process.argv.length === 3, "Usage: node --import tsx training/distil/v2/review.ts RUN_DIRECTORY");
const root = resolve(directory);
const rows = async (file: string): Promise<DataRow[]> => (await readFile(`${root}/${file}`, "utf8")).trim().split(/\r?\n/u).filter(Boolean).map((line) => JSON.parse(line));
const catalog: Record<string, Context> = JSON.parse(await readFile(`${root}/contexts.json`, "utf8"));
const seeds = await rows("input/train.jsonl"), tests = await rows("input/test.jsonl");
const downloaded = await rows("download/train.jsonl"), downloadedTests = await rows("download/test.jsonl");
const pair = (row: DataRow) => row.messages.filter((message) => message.role !== "system");
const key = (row: DataRow) => stable(pair(row));
const seedKeys = new Set(seeds.map(key));
const generated = downloaded.map((row, index) => ({ row, downloadRow: index + 1 })).filter(({ row }) => !seedKeys.has(key(row)));
const seedPreserved = seeds.every((seed) => downloaded.some((row) => key(row) === key(seed)));
const testUnchanged = stable(tests.map(pair)) === stable(downloadedTests.map(pair));
assert(seedPreserved && testUnchanged, "Original seeds or platform tests changed");
const blocked = new Set([...seeds, ...tests].map((row) => normalize(JSON.parse(pair(row)[0].content).guestMessage)));
const seen = new Set<string>(), reasons: Record<string, number> = {};
const generatedCounts = Object.fromEntries(intents.map((label) => [label, 0]));
const acceptedCounts = { ...generatedCounts };
const accepted: DataRow[] = [];
const findings = generated.map(({ row, downloadRow }) => {
  const result = inspectRow(row, catalog);
  const label = pair(row).at(-1)?.content ?? "";
  if (label in generatedCounts) generatedCounts[label as keyof typeof generatedCounts]++;
  let reason: string | null = result.valid ? null : result.reason;
  if (result.valid) {
    if (blocked.has(result.guestKey)) reason = "seed_or_test_utterance_duplicate";
    else if (seen.has(result.guestKey)) reason = "generated_utterance_duplicate";
    seen.add(result.guestKey);
    if (!reason) { accepted.push(row); acceptedCounts[result.label]++; }
  }
  if (reason) reasons[reason] = (reasons[reason] ?? 0) + 1;
  return { downloadRow, label, reason, input: result.valid ? result.input : pair(row)[0]?.content };
});
const summary = { revision: "v2", seedRows: seeds.length, platformTestRows: tests.length,
  downloadedTrainRows: downloaded.length, generatedRows: generated.length, structuralCandidates: accepted.length,
  rejectedRows: generated.length - accepted.length, rejectionReasons: reasons, generatedLabelCounts: generatedCounts,
  candidateLabelCounts: acceptedCounts, missingCandidateLabels: intents.filter((label) => !acceptedCounts[label]),
  seedsPreserved: seedPreserved, platformTestsUnchanged: testUnchanged,
  status: "Structural candidates only; semantic review and model evaluation remain pending", modelTrainingStarted: false };
await writeFile(`${root}/generated-only.jsonl`, generated.map(({ row }) => JSON.stringify(row)).join("\n") + "\n");
await writeFile(`${root}/accepted-candidates.jsonl`, accepted.map((row) => JSON.stringify(row)).join("\n") + (accepted.length ? "\n" : ""));
await writeFile(`${root}/structural-review.json`, JSON.stringify({ summary, findings }, null, 2) + "\n");
console.log(JSON.stringify(summary, null, 2));
