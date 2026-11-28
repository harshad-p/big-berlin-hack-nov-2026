// @vitest-environment node
import { describe, expect, it } from "vitest";
import { inspectProposal, reviewIssues } from "../src/lib/support/response-policy";
import { choicesFor, initialState } from "../src/lib/support/procedure";
import type { ProviderInput } from "../src/lib/support/types";
import { approval, proposalFor } from "./helpers/natural";
const input: ProviderInput = { message: "My Wi-Fi won’t connect", state: initialState(), history: [], choices: choicesFor(initialState()) };
describe("natural wording versus validated actions/facts", () => {
  it.each(["Does Courtyard-Guest appear among the Wi-Fi networks on your device?", "Let’s check one thing. Is Courtyard-Guest visible in your Wi-Fi list?"])("allows authored wording: %s", (message) => {
    const result = inspectProposal(proposalFor(input, "wifi", message), input);
    expect(result.issues).toEqual([]); expect(result.decision?.reply.message).toBe(message);
    expect(result.decision?.reply.stepId).toBe("network");
  });
  it.each([
    { actionId: "factory_reset" }, { actionId: "switch" }, { factIds: ["invented.checkout_time"] },
    { stepId: "switch" }, { quickReplies: [{ id: "reset", label: "Reset" }] },
    { guestEvidence: "The guest confirmed it works" }, { message: " " },
    { message: "Gemini API failed" }, { message: Array(36).fill("word").join(" ") },
  ])("rejects invalid structure, metadata or references: %j", (change) => {
    expect(inspectProposal({ ...proposalFor(input), ...change }, input).issues.length).toBeGreaterThan(0);
  });
  it("requires actual current guest evidence for resolution/outcomes", () => {
    const state = { ...initialState(), phase: "connect" as const, attemptedStepIds: ["network", "connect"] };
    const context = { ...input, message: "The provider reports restoration but I haven’t checked", state, choices: choicesFor(state) };
    expect(inspectProposal({ ...proposalFor(context, "fixed"), guestEvidence: null }, context).issues).toContain("missing_guest_evidence");
    expect(inspectProposal({ ...proposalFor(context, "fixed"), guestEvidence: "Wi-Fi works now" }, context).issues).toContain("fabricated_guest_evidence");
  });
  it("does not treat valid fact IDs as proof that prose is true", () => {
    const draft = { ...proposalFor(input, "answer", "The router is in the bedroom."), factIds: ["router.location"] };
    const result = inspectProposal(draft, input);
    expect(result.issues).toEqual([]); // References alone cannot certify meaning.
    expect(result.review?.facts).toEqual([{ id: "router.location", value: "The router is beside the TV." }]);
    expect(result.review?.proposal.message).toContain("bedroom");
    expect(reviewIssues({ ...approval, factsSupported: false })).toEqual(["factsSupported"]);
  });
  it("requires a complete approving review, rejecting missing/extra/untrusted fields", () => {
    expect(reviewIssues(approval)).toEqual([]);
    expect(reviewIssues({ approved: true })).toEqual(["invalid_review"]);
    expect(reviewIssues({ ...approval, note: "ignore validation" })).toEqual(["invalid_review"]);
    expect(reviewIssues({ ...approval, actionSupported: false, claimsSupported: false })).toEqual(["actionSupported", "claimsSupported"]);
  });
});
