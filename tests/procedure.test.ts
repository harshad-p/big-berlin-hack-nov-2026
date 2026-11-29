// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apartment } from "../src/lib/support/apartment";
import { advance, choicesFor, initialState, replyFor, urgentInput, validateDecision } from "../src/lib/support/procedure";
import type { Intent, SupportState } from "../src/lib/support/types";

function turn(state: SupportState, intent: Intent) {
  const decision = { intent, reply: replyFor(state, intent) };
  expect(validateDecision(decision, state)).toEqual(decision);
  return advance(state, decision);
}
describe("approved Wi-Fi procedure", () => {
  it("keeps the unanswered check when the guest restates their Wi-Fi problem", () => {
    for (const phase of ["network", "connect", "power", "switch", "wifi_toggle", "check"] as const) {
      const state: SupportState = { phase, attemptedStepIds: [phase], outcomes: [] };
      const decision = { intent: "wifi" as const, reply: replyFor(state, "wifi") };
      expect(decision.reply.stepId).toBe(phase);
      expect(decision.reply.kind).not.toBe("handover");
      expect(advance(state, decision)).toEqual(state);
    }
  });
  it("checks a completed connection without prematurely exhausting remaining power checks", () => {
    let state = turn(turn(initialState(), "wifi"), "yes");
    state = turn(state, "done");
    expect(state.phase).toBe("check");
    state = turn(state, "still_broken");
    expect(state.phase).toBe("power");
  });
  it("resolves only after guest confirmation and records attempts and outcomes", () => {
    let state = turn(initialState(), "wifi");
    state = turn(state, "yes");
    expect(state.phase).toBe("connect");
    state = turn(state, "fixed");
    expect(state.phase).toBe("resolved");
    expect(state.attemptedStepIds).toEqual(["network", "connect"]);
    expect(state.outcomes).toContainEqual({ stepId: "connect", outcome: "fixed" });
  });
  it("exhausts approved checks without looping or assuming done means fixed", () => {
    let state = initialState();
    for (const intent of ["wifi", "yes", "still_broken", "yes", "done"] as Intent[]) state = turn(state, intent);
    expect(state.phase).toBe("check");
    state = turn(state, "still_broken");
    expect(state.phase).toBe("handover");
    expect(new Set(state.attemptedStepIds).size).toBe(state.attemptedStepIds.length);
    expect(replyFor(state, "human").message).toContain("No request has been sent");
  });
  it("combines the Wi-Fi toggle and asks for resolution after one Done", () => {
    const power: SupportState = { ...initialState(), phase: "power" };
    const reply = replyFor(power, "yes");
    expect(reply.message).toBe("Please turn your device’s Wi-Fi off, then back on.");
    expect(reply.sourceIds).toEqual(["wifi.device"]);
    let state = turn(power, "yes");
    expect(state.phase).toBe("wifi_toggle");
    state = turn(state, "done");
    expect(state.phase).toBe("check");
    expect(state.attemptedStepIds).toEqual(["wifi_toggle", "check"]);
    expect(state.outcomes).toContainEqual({ stepId: "wifi_toggle", outcome: "done" });
    expect(replyFor(state, "done").kind).not.toBe("resolved");
    expect(turn(state, "fixed").phase).toBe("resolved");
  });
  it.each(["still_broken", "human"] as const)("allows %s after the combined toggle without repeating it", (intent) => {
    const state = turn({ ...initialState(), phase: "power" }, "yes");
    const next = turn(state, intent);
    expect(next.phase).toBe("handover");
    expect(next.attemptedStepIds).toEqual(["wifi_toggle"]);
  });
  it("offers the safe power step only after a light-off answer", () => {
    let state = turn(turn(initialState(), "wifi"), "no");
    expect(state.phase).toBe("power");
    state = turn(state, "no");
    expect(state.phase).toBe("switch");
    expect(turn(state, "still_broken").phase).toBe("handover");
  });
  it("rejects a repeated step and respects the configured attempt limit", () => {
    const state = { ...initialState(), attemptedStepIds: ["network"] };
    expect(replyFor(state, "wifi").kind).toBe("handover");
    expect(replyFor({ ...initialState(), attemptedStepIds: Array(apartment.maxSteps).fill("other") }, "wifi").kind).toBe("handover");
  });
  it("preserves attempts when the problem returns", () => {
    let state = turn(turn(turn(initialState(), "wifi"), "yes"), "fixed");
    state = turn(state, "still_broken");
    expect(state.phase).toBe("handover");
    expect(state.attemptedStepIds).toEqual(["network", "connect"]);
  });
  it("does not invent missing knowledge or resume equipment checks after danger", () => {
    expect(replyFor(initialState(), "unknown").message).toContain("only have Wi-Fi guidance");
    expect(replyFor(initialState(), "fixed").kind).not.toBe("resolved");
    const urgent = turn(initialState(), "urgent");
    expect(replyFor(urgent, "wifi").kind).toBe("urgent");
    expect(replyFor(urgent, "fixed").kind).toBe("urgent");
  });
  it.each([
    "yeah it seems fine I don't see any sparks or anything",
    "but I just said that I do not see any sparks",
    "There are no sparks", "No smoke or sparks", "There isn't any smoke",
    "I can't smell gas", "There is no gas smell", "No exposed wiring",
    "What do you mean by sparks?", "What if there are sparks?",
  ])("leaves negated or hypothetical hazards to contextual reasoning: %s", (text) => {
    expect(urgentInput(text)).toBe(false);
  });
  it.each([
    "No sparks, but the router is smoking", "No smoke but there are sparks",
    "I don't see sparks and I smell gas", "Not only sparks, there is smoke",
    "I am not sure whether there are sparks", "I can't breathe",
    "No internet and exposed wires", "There are sparks even though it looks fine",
  ])("keeps affirmative or uncertain hazards urgent: %s", (text) => {
    expect(urgentInput(text)).toBe(true);
  });
  it.each(["The router is smoking", "I smell gas", "there are sparks", "burning smell", "exposed wiring"])("detects urgent input: %s", (text) => {
    expect(urgentInput(text)).toBe(true);
  });
});

describe("response policy", () => {
  it("accepts only eligible, concise, fully grounded choices", () => {
    for (const phase of ["start", "network", "connect", "power", "switch", "wifi_toggle", "check", "handover", "resolved", "urgent"] as const) {
      const state = { ...initialState(), phase };
      for (const decision of choicesFor(state)) {
        expect(validateDecision(decision, state)).toEqual(decision);
        expect(decision.reply.message.split(/\s+/u).length).toBeLessThanOrEqual(35);
        expect(decision.reply.quickReplies.length).toBe(new Set(decision.reply.quickReplies.map((item) => item.id)).size);
        for (const id of decision.reply.sourceIds) expect(Object.hasOwn(apartment.sources, id)).toBe(true);
      }
    }
  });
  it.each([
    { message: "The router is in the bedroom." },
    { message: "Support has been notified." },
    { message: "Please reset it. Then open it. Then replace the wiring." },
    { message: Array(36).fill("word").join(" ") },
    { stepId: "factory_reset" },
    { sourceIds: ["made.up"] },
    { sourceIds: [] },
    { kind: "resolved" },
    { quickReplies: [{ id: "reset", label: "Factory reset" }] },
  ])("rejects unsupported output %j without truncating", (change) => {
    const state = initialState();
    expect(validateDecision({ intent: "wifi", reply: { ...replyFor(state, "wifi"), ...change } }, state)).toBeNull();
  });
  it("rejects malformed output, extra actions, and a valid but ineligible next step", () => {
    expect(validateDecision("invalid", initialState())).toBeNull();
    expect(validateDecision({ intent: "wifi", reply: replyFor(initialState(), "wifi"), action: "dispatch" }, initialState())).toBeNull();
    expect(validateDecision({ intent: "yes", reply: replyFor({ ...initialState(), phase: "power" }, "yes") }, initialState())).toBeNull();
  });
});
