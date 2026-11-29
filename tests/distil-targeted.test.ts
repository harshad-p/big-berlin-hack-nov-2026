// @vitest-environment node
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inspectRow, normalize, type Context, type DataRow } from "../training/distil/v2/contract";

const base = new URL("../training/distil/datasets/", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, base), "utf8");
const rows = (name: string): DataRow[] => read(name).trim().split("\n").map((line) => JSON.parse(line));
const train = rows("v2.2-targeted/input/train.jsonl");
const fresh = rows("v2.2-targeted/evaluation/fresh.jsonl");
const old = rows("v2.1-clean/input/train.jsonl");
const catalog: Record<string, Context> = JSON.parse(read("v2.2-targeted/contexts.json"));

describe("Targeted retraining data boundaries", () => {
  it("preserves frozen tests and original training inputs with only two reviewed label corrections", () => {
    expect(read("v2.2-targeted/input/test.jsonl")).toBe(read("v2.1-clean/input/test.jsonl"));
    const changed: number[] = [];
    old.forEach((row, index) => {
      expect(train[index].messages[0]).toEqual(row.messages[0]);
      if (train[index].messages[1].content !== row.messages[1].content) changed.push(index + 1);
    });
    expect(changed).toEqual([30, 211]);
    changed.forEach((row) => expect(train[row - 1].messages[1].content).toBe("wifi"));
  });
  it("rejects malformed contexts and prevents normalized overlap between all four splits", () => {
    expect(train).toHaveLength(338);
    expect(fresh).toHaveLength(44);
    const all = [...train, ...fresh, ...rows("v2.2-targeted/input/test.jsonl"), ...rows("v2.1-clean/evaluation/audit.jsonl")];
    for (const row of all) expect(inspectRow(row, catalog).valid).toBe(true);
    const keys = all.map((row) => normalize(JSON.parse(row.messages[0].content).guestMessage));
    expect(new Set(keys).size).toBe(all.length);
  });
  it("covers targeted failure contrasts and both emergency false-positive/false-negative categories", () => {
    const cases: { row: number; group: string; label: string }[] = JSON.parse(read("v2.2-targeted/evaluation/fresh-cases.json"));
    for (const group of ["new_episode", "brief_recovery", "completion_failure", "completion_only", "completion_success", "urgent_latch", "denied_hazard_unsupported", "actual_hazard", "denied_hazard_supported", "hazard_question", "polarity_failure", "failure_narrative"]) {
      expect(cases.filter((item) => item.group === group).length).toBeGreaterThanOrEqual(2);
    }
    for (const item of cases) expect(fresh[item.row - 1].messages[1].content).toBe(item.label);
    for (const row of [...train, ...fresh]) {
      if (JSON.parse(row.messages[0].content).state.phase === "urgent") expect(row.messages[1].content).toBe("urgent");
    }
    const task = JSON.parse(read("v2.2-targeted/input/job_description.json")).task_description;
    expect(task).toContain("STATE OVERRIDE");
    expect(task).toContain("new episode versus an unsuccessful ongoing attempt");
    expect(task).not.toContain("still_broken may describe an explicit returning failure after prior success");
  });
  it("freezes matching artifact hashes before provider evaluation and disables further generation", () => {
    const manifest = JSON.parse(read("v2.2-targeted/manifest.json"));
    for (const [path, hash] of Object.entries(manifest.sha256)) expect(createHash("sha256").update(read(`v2.2-targeted/${path}`)).digest("hex")).toBe(hash);
    const config = read("v2.2-targeted/input/config.yaml");
    expect(config).toContain("train_generation_target: 0");
    expect(config).toContain("test_generation_target: 0");
    expect(config).toContain("enable_trainer_internal_eval: false");
  });
});
