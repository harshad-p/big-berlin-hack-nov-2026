// @vitest-environment node
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inspectRow, intents, normalize, type Context, type DataRow } from "../training/distil/v2/contract";

const source = new URL("../training/distil/runs/sample-002/", import.meta.url);
const cleaned = new URL("../training/distil/datasets/v2.1-clean/", import.meta.url);
const read = (base: URL, path: string) => readFileSync(new URL(path, base), "utf8");
const rows = (text: string): DataRow[] => text.trim().split("\n").map((line) => JSON.parse(line));
const train = rows(read(cleaned, "input/train.jsonl"));
const original = rows(read(source, "download/train.jsonl"));
const catalog: Record<string, Context> = JSON.parse(read(cleaned, "contexts.json"));
const provenance: { rows: { trainRow: number; sourceDownloadRow: number }[] } = JSON.parse(read(cleaned, "provenance.json"));
const pair = (row: DataRow) => row.messages.filter((message) => message.role !== "system");

describe("Reviewed Distil training dataset", () => {
  it("corrects five reviewed labels and explicitly retains the uncertain result", () => {
    const expected = new Map([[113, "no"], [121, "acknowledge"], [127, "repeat"], [193, "no"], [233, "clarify"], [245, "no"]]);
    for (const [sourceRow, label] of expected) {
      const item = provenance.rows.find((row) => row.sourceDownloadRow === sourceRow);
      expect(item).toBeDefined();
      expect(train[item!.trainRow - 1].messages[1].content).toBe(label);
    }
  });
  it("preserves every guest message and complete context, changing only the five reviewed targets", () => {
    let changes = 0;
    for (const item of provenance.rows) {
      const before = pair(original[item.sourceDownloadRow - 1]);
      const after = train[item.trainRow - 1].messages;
      expect(after[0]).toEqual(before[0]);
      if (before[1].content !== after[1].content) changes++;
      expect(after.map((message) => message.role)).toEqual(["user", "assistant"]);
    }
    expect(changes).toBe(5);
  });
  it("excludes all four rejected rows and accepts only approved complete snapshots", () => {
    const included = new Set(provenance.rows.map((row) => row.sourceDownloadRow));
    for (const sourceRow of [114, 190, 211, 225]) expect(included.has(sourceRow)).toBe(false);
    expect(train).toHaveLength(254);
    for (const row of train) expect(inspectRow(row, catalog).valid).toBe(true);
  });
  it("preserves test and reserved audit bytes and prevents exact normalized split leakage", () => {
    expect(read(cleaned, "input/test.jsonl")).toBe(read(source, "input/test.jsonl"));
    const audit = readFileSync(new URL("../training/distil/v2/evaluation/audit.jsonl", import.meta.url), "utf8");
    expect(read(cleaned, "evaluation/audit.jsonl")).toBe(audit);
    const sets = [train, rows(read(cleaned, "input/test.jsonl")), rows(audit)].map((split) => split.map((row) => normalize(JSON.parse(row.messages[0].content).guestMessage)));
    const combined = sets.flat();
    expect(new Set(combined).size).toBe(combined.length);
  });
  it("covers all fifteen labels, uses the reviewed task, and records matching file hashes", () => {
    expect(new Set(train.map((row) => row.messages[1].content))).toEqual(new Set(intents));
    const job = JSON.parse(read(cleaned, "input/job_description.json"));
    expect(job.task_description).toContain("v2.1-clean");
    expect(job.task_description).toContain("EVEN WHEN");
    const manifest = JSON.parse(read(cleaned, "manifest.json"));
    for (const [path, hash] of Object.entries(manifest.sha256)) {
      expect(createHash("sha256").update(read(cleaned, path)).digest("hex")).toBe(hash);
    }
  });
});
