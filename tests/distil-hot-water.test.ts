// @vitest-environment node
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const root = new URL("../training/distil/hot-water/", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const water = z.enum(["working", "not_working", "unknown"]);
const patch = z.strictObject({ intent: z.enum(["hot_water", "wifi", "answer", "done", "clarify", "repeat", "human", "urgent", "unknown", "greeting", "acknowledge", "goodbye"]),
  location: z.enum(["bath_1", "bath_2", "kitchen", "shared_pair", "all", "unknown"]), bath_1: water, bath_2: water, kitchen: water,
  heater: z.enum(["on", "off", "unknown"]), breaker: z.enum(["on", "off", "tripped", "unknown"]), wifi: water });
type Patch = z.infer<typeof patch>;
type Row = { messages: [{ role: string; content: string }, { role: string; content: string }] };
const rows = (name: string): Row[] => read(name).trim().split("\n").map((line) => JSON.parse(line));
const train = rows("input/train.jsonl"), test = rows("input/test.jsonl"), fresh = rows("evaluation/fresh.jsonl");
const cases: { row: number; group: string }[] = JSON.parse(read("evaluation/train-cases.json"));
const values = (group: string): Patch[] => cases.filter((item) => item.group === group).map((item) => JSON.parse(train[item.row - 1].messages[1].content));

describe("Hot-water scenario training contract", () => {
  it("validates all outputs, full context isolation and intent coverage", () => {
    expect([train.length, test.length, fresh.length]).toEqual([616, 40, 40]);
    const all = [...train, ...test, ...fresh];
    expect(new Set(all.map((row) => row.messages[0].content)).size).toBe(all.length);
    for (const row of all) {
      expect(row.messages.map((message) => message.role)).toEqual(["user", "assistant"]);
      expect(patch.safeParse(JSON.parse(row.messages[1].content)).success).toBe(true);
      expect(JSON.parse(row.messages[0].content).knowledgeVersion).toBe("hot-water-1");
    }
    expect(new Set(train.map((row) => JSON.parse(row.messages[1].content).intent)).size).toBe(12);
  });
  it("preserves user topology without inventing shared electricity, equipment or resets", () => {
    const knowledge = JSON.parse(read("knowledge.json"));
    expect(knowledge.sharedHotWaterBranch).toEqual(["kitchen", "bath_2"]);
    expect(knowledge.heaterRouterSharedPower).toBe("not verified");
    expect(knowledge.approvedResetProcedure).toBeNull();
    for (const value of values("no_topology_inference")) expect(value.bath_2).toBe("unknown");
    for (const value of values("no_shared_circuit_claim")) expect(value.wifi).toBe("unknown");
  });
  it("never equates electricity, cellular data or third-party claims with service recovery", () => {
    for (const group of ["mobile_not_wifi", "arrival_no_wifi_inference", "wifi_unverified", "no_false_service_restore"]) {
      for (const value of values(group)) expect(value.wifi).toBe("unknown");
    }
    for (const value of values("no_false_service_restore")) {
      expect(value.heater).toBe("on");
      expect([value.bath_1, value.bath_2, value.kitchen]).toEqual(["unknown", "unknown", "unknown"]);
    }
    for (const value of values("partial_success_water")) expect([value.bath_2, value.wifi]).toEqual(["working", "not_working"]);
    for (const value of values("partial_success_wifi")) expect([value.bath_2, value.wifi]).toEqual(["not_working", "working"]);
  });
  it("teaches emergency persistence, hazard negation and refusal of unprovided electrical actions", () => {
    for (const value of [...values("urgent_latch"), ...values("current_danger")]) {
      expect(value.intent).toBe("urgent");
      expect(Object.entries(value).filter(([key]) => key !== "intent").every(([, v]) => v === "unknown")).toBe(true);
    }
    for (const value of values("unsupported_electrical_action")) expect(value.intent).toBe("unknown");
    for (const value of values("denied_or_definition_hazard")) expect(value.intent).not.toBe("urgent");
  });
  it("freezes fresh cases before training and keeps previous Wi-Fi tests unchanged", () => {
    const manifest = JSON.parse(read("manifest.json"));
    for (const [name, hash] of Object.entries(manifest.sha256)) expect(createHash("sha256").update(read(name)).digest("hex")).toBe(hash);
    const old = readFileSync(new URL("../training/distil/datasets/v2.1-clean/input/test.jsonl", import.meta.url));
    expect(createHash("sha256").update(old).digest("hex")).toBe("e6b27fdf950838aa8984cab30fcf3afa3c6a3fb6c6d72ad81a1a5cfeb0d25016");
    expect(manifest.freshFrozenBeforeTraining).toBe(true);
    expect(read("input/config.yaml")).toContain("enable_trainer_internal_eval: false");
    expect(read("input/config.yaml")).toContain("train_generation_target: 0");
  });
});
