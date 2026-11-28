import { facts, planFor } from "../../src/lib/support/response-policy";
import type { Intent, Proposal, ProviderInput, Review } from "../../src/lib/support/types";
export const approval: Review = { intentSupported: true, factsSupported: true, actionSupported: true, claimsSupported: true, oneStep: true };
export function proposalFor(input: ProviderInput, intent: Intent = "wifi", wording?: string): Proposal {
  intent = input.forcedIntent ?? intent;
  const decision = input.choices.find((choice) => choice.intent === intent)!;
  const message = wording ?? decision.reply.message;
  const factIds = Object.entries(facts).filter(([, fact]) => (fact.source && decision.reply.sourceIds.includes(fact.source)) || (fact.value.length > 3 && message.includes(fact.value))).map(([id]) => id);
  return { intent, message, actionId: planFor(input, decision).actionId, factIds, guestEvidence: ["yes", "no", "done", "still_broken", "fixed"].includes(intent) ? input.message : null };
}
