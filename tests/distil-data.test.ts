import { describe, expect, it } from "vitest";
import { buildContexts, inspectRow } from "../training/distil/v2/contract";

const catalog = buildContexts();
const example = (context = catalog.switch, label = "repeat") => ({ messages: [
  { role: "user", content: JSON.stringify({ ...context, guestMessage: "No human, just repeat the step." }) },
  { role: "assistant", content: label },
] });
describe("Distil generated data boundary", () => {
  it("allows approved context and each new conversational intent", () => {
    for (const label of ["repeat", "echo", "clarify", "acknowledge", "goodbye"]) {
      expect(inspectRow(example(catalog.switch, label), catalog).valid).toBe(true);
    }
  });
  it("rejects invented phases, missing outcomes and malformed user JSON", () => {
    const missing = JSON.parse(example().messages[0].content);
    delete missing.state.outcomes;
    const row = example(); row.messages[0].content = JSON.stringify(missing);
    expect(inspectRow(row, catalog)).toMatchObject({ valid: false, reason: "input_schema" });
    missing.state.outcomes = []; missing.state.phase = "router";
    row.messages[0].content = JSON.stringify(missing);
    expect(inspectRow(row, catalog)).toMatchObject({ valid: false, reason: "input_schema" });
    row.messages[0].content = "{bad json";
    expect(inspectRow(row, catalog)).toMatchObject({ valid: false, reason: "input_not_json" });
  });
  it("rejects invented reset advice even when the phase and output label are valid", () => {
    const row = example({ ...catalog.switch, lastAssistantMessage: "Press the router reset button for five seconds." }, "done");
    expect(inspectRow(row, catalog)).toMatchObject({ valid: false, reason: "unapproved_context" });
  });
  it("rejects coherent-looking state changes that do not match a complete approved snapshot", () => {
    const changed = structuredClone(catalog.switch);
    changed.state.attemptedStepIds = ["network", "switch"];
    expect(inspectRow(example(changed), catalog)).toMatchObject({ valid: false, reason: "unapproved_context" });
  });
  it("keeps urgent context urgent and rejects explanatory outputs", () => {
    expect(inspectRow(example(catalog.urgent, "goodbye"), catalog)).toMatchObject({ valid: false, reason: "urgent_priority" });
    expect(inspectRow(example(catalog.urgent, "urgent"), catalog).valid).toBe(true);
    expect(inspectRow(example(catalog.switch, "repeat because they asked again"), catalog)).toMatchObject({ valid: false, reason: "label" });
  });
  it("accepts the approved echo-confirmation question without inventing another procedure phase", () => {
    expect(catalog.switch_echo.state.phase).toBe("switch");
    expect(inspectRow(example(catalog.switch_echo, "acknowledge"), catalog).valid).toBe(true);
  });
});
