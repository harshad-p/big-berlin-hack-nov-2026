// Explicit live provider check; fictional data, never part of the unit suite.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { geminiModels, GeminiReasoner } from "../src/lib/providers/gemini";
import { SupportService } from "../src/lib/support/service";
import { choicesFor } from "../src/lib/support/procedure";
import { inspectProposal, reviewIssues } from "../src/lib/support/response-policy";
import type { ProviderInput, ReviewInput } from "../src/lib/support/types";
assert.ok(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL, "Configure server credentials first");
const provider = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL, repairModel: process.env.GEMINI_REPAIR_MODEL });
const turns: unknown[] = [];
let calls: { stage: string; ms: number }[] = [];
let accepted: ReviewInput | undefined;
let diagnostics: unknown[] = [];
const service = new SupportService({
  async decide(input, signal) {
    const start = Date.now();
    try { const draft = await provider.decide(input, signal); diagnostics.push({ stage: "author", draft, issues: inspectProposal(draft, input).issues }); return draft; }
    finally { calls.push({ stage: "author", ms: Date.now() - start }); }
  },
  async review(input, signal) {
    const start = Date.now();
    try { const review = await provider.review(input, signal); diagnostics.push({ stage: "review", proposal: input.proposal, result: review }); if (!reviewIssues(review).length) accepted = input; return review; }
    finally { calls.push({ stage: "review", ms: Date.now() - start }); }
  },
});
const { id } = service.open();
async function send(guest: string, phase?: string, repeat = false) {
  calls = []; accepted = undefined; diagnostics = [];
  const before = service.read(id);
  const start = Date.now();
  const result = await service.send(id, { requestId: randomUUID(), revision: before.revision, message: guest, channel: "voice" });
  const ms = Date.now() - start;
  const reviewed = accepted as ReviewInput | undefined;
  turns.push({ guest, reply: result.reply, latencyMs: ms, calls, diagnostics, intent: reviewed?.proposal.intent, stateBefore: reviewed?.state });
  console.log(`${ms}ms ${result.reply.kind}: ${result.reply.message}`);
  assert.notEqual(result.reply.kind, "urgent"); assert.notEqual(result.reply.kind, "fallback");
  if (repeat) { assert.deepEqual(result.reply, before.reply); assert.equal(calls.length, 0); }
  else { assert.equal(reviewed?.proposal.message, result.reply.message); if (phase) assert.equal(reviewed?.state.phase, phase); }
  return result;
}
let passed = false;
let baseline: unknown;
try {
  await send("The Wi-Fi isn't working.");
  await send("No, that network is not listed.", "network");
  const instruction = await send("No, the router's light is off.", "power");
  assert.equal(instruction.reply.stepId, "switch");
  // Measure the previous serial author/review path for the same repeat request.
  const state = accepted!.state;
  const switchState = { ...state, phase: "switch" as const, attemptedStepIds: [...state.attemptedStepIds, "switch"] };
  const repeatInput: ProviderInput = { message: "I'm sorry, could you repeat that? I did not get you.", state: switchState, history: service.read(id).messages, choices: choicesFor(switchState, { lastGuidance: instruction.reply }), forcedIntent: "repeat" };
  const start = Date.now();
  const proposal = await provider.decide(repeatInput);
  const inspected = inspectProposal(proposal, repeatInput);
  assert.deepEqual(inspected.issues, []);
  assert.deepEqual(reviewIssues(await provider.review(inspected.review!)), []);
  baseline = { serialRepeatMs: Date.now() - start, proposal };
  await send(repeatInput.message, undefined, true);
  await send("ah what do you mean by completely safe", "switch");
  await send("yeah it seems fine I don't see any sparks or anything", "switch");
  assert.ok(["clarify", "acknowledge"].includes(accepted!.proposal.intent));
  await send("but I just said that I do not see any sparks", "switch");
  assert.ok(["clarify", "acknowledge"].includes(accepted!.proposal.intent));
  await send("I've now switched the socket on.", "switch");
  assert.equal(service.read(id).reply.kind, "resolution_check");
  await send("Yes, the Wi-Fi works and websites load now.", "check");
  assert.equal(service.read(id).reply.kind, "resolved");
  const danger = await service.send(id, { requestId: randomUUID(), revision: service.read(id).revision, message: "No sparks but now I smell gas" });
  assert.equal(danger.reply.kind, "urgent");
  passed = true;
} finally {
  await writeFile(new URL("../docs/verification/m2-safety-conversation.json", import.meta.url), JSON.stringify({ checkedAt: new Date().toISOString(), models: geminiModels({ model: process.env.GEMINI_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL, repairModel: process.env.GEMINI_REPAIR_MODEL }), passed, scope: "Live Gemini text through shared voice/text support service; no physical audio check", baseline, turns }, null, 2) + "\n");
}
