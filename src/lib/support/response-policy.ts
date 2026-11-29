import { outcomeEligible } from "./procedure";
import { apartment, type SourceId } from "./apartment";
import { proposalSchema, reviewSchema, type Decision, type Intent, type Proposal, type ProviderInput, type ReviewInput } from "./types";

// Atomic facts are supplied at runtime, never learned from guest claims/history.
export const facts = {
  "apartment.name": { value: apartment.name, source: undefined },
  "apartment.location": { value: apartment.location, source: undefined },
  "stay.arrival": { value: apartment.stay.arrival, source: undefined },
  "stay.departure": { value: apartment.stay.departure, source: undefined },
  "stay.guests": { value: String(apartment.stay.guests), source: undefined },
  "wifi.network": { value: apartment.wifi.network, source: "wifi.network" },
  "wifi.password": { value: apartment.wifi.password, source: "wifi.network" },
  "router.location": { value: "The router is beside the TV.", source: "wifi.router" },
  "support.contact": { value: "Use the host contact in the booking confirmation. This demo has no working host contact or dispatch. Application code can save requests to its local demo inbox after this reply is validated.", source: "support.contact" },
  "safety.emergency": { value: apartment.sources["safety.urgent"].text, source: "safety.urgent" },
} satisfies Record<string, { value: string; source: SourceId | undefined }>;
export type FactId = keyof typeof facts;
function runtimeFacts(input: ProviderInput): Record<string, { value: string; source: SourceId | undefined }> {
  const incident = input.ticket?.incident;
  return { ...facts, ...(incident ? { "support.incident": {
    value: `Local demo support manually reports this apartment's shared Wi-Fi incident as ${incident.status}. This report does not confirm that the guest's Wi-Fi works.`, source: undefined,
  } } : {}) };
}
export const actionDescriptions = {
  network: "Ask whether the guest can see the approved apartment Wi-Fi network in device settings.",
  connect: "Ask the guest to connect to the approved network with its approved password; details are available in More details.",
  power: "Ask whether the router beside the TV has a power light on. Do not infer the answer.",
  switch: "Only if the wall socket looks safe, ask the guest to switch that socket on once. Never touch damaged equipment, open equipment or power-cycle/reset the router.",
  wifi_toggle: "Ask the guest to turn device Wi-Fi off and back on as one familiar toggle step, not restart/reset the router.",
  check: "Ask whether Wi-Fi is actually working now; completing an action is not confirmation that the problem is fixed.",
} as const;
const goals: Record<Intent, string> = {
  wifi: "Only for a reported Wi-Fi problem or troubleshooting request, help using the permitted next action. Pure factual questions use answer and preserve state.",
  yes: "Interpret the affirmative answer to the actual preceding question, then use the permitted next action.",
  no: "Interpret a negative answer to the actual preceding question, then use the permitted next action.",
  done: "Acknowledge completion of the last action and check the actual outcome. Never assume resolution.",
  still_broken: "Acknowledge the reported failure and use the permitted next action, or stop when no checks remain.",
  fixed: "Acknowledge explicit guest confirmation that Wi-Fi works. Never claim the app repaired anything.",
  human: "Prepare human handover without claiming it is saved yet. Application code will save the conversation to the local demo inbox; no real host is contacted.",
  urgent: "Give the supplied urgent guidance without ordinary troubleshooting.",
  unknown: "Respond naturally to unsupported/missing knowledge; do not invent facts or force an unrelated repair. Offer booking contact only if useful.",
  greeting: "Respond warmly to the greeting in context. Do not treat it as a failed repair or repeat equipment instructions unprompted.",
  repeat: "Repeat the relevant previous guidance the guest asked to hear. Treat it as a reminder/quote, never a new attempt or a reported outcome.",
  echo: "The guest echoed your words without reporting an outcome. Clarify whether they tried the step; never infer success or failure.",
  clarify: "Respond to the actual misunderstanding in context with one useful clarification. Do not force a handover or assume the step failed.",
  acknowledge: "Respond naturally to thanks/acknowledgment/not-yet. Give the guest time without assuming completion or restarting steps.",
  goodbye: "Give a brief natural sign-off. The voice conversation will stop; the issue stays in its current state.",
  answer: "Answer the guest's factual question using only declared runtime facts. Preserve the active procedure and do not add repair actions.",
};
export function planFor(input: ProviderInput, decision: Decision): ReviewInput["plan"] {
  const { reply, intent } = decision;
  const repeatStep = intent === "repeat" ? [...input.history].reverse().find((item) => item.reply?.stepId)?.reply?.stepId : undefined;
  const currentStep = ["clarify", "acknowledge"].includes(intent) && Object.hasOwn(actionDescriptions, input.state.phase) ? input.state.phase : undefined;
  const actionId = (reply.stepId ?? repeatStep ?? currentStep ?? null) as Proposal["actionId"];
  const historical = intent === "repeat" && !!repeatStep && repeatStep !== input.state.phase;
  return {
    intent, actionId,
    goal: reply.kind === "handover" ? goals.human : reply.kind === "resolved" ? goals.fixed : goals[intent],
    actionDescription: actionId ? `${currentStep ? "Clarify/remind the CURRENT step only; do not infer completion, record another attempt or ask to perform it again if already tried. " : ""}${actionDescriptions[actionId]}` : null, historical,
  };
}
// Keep every spoken word; omit duplicated UI metadata and opaque message IDs
// from provider payloads. State/plans remain the authoritative action boundary.
export function conversationHistory(history: ProviderInput["history"]) {
  return history.map(({ role, text }) => ({ role, text }));
}
export function authoringContext(input: ProviderInput) {
  return {
    ticket: input.ticket ?? null, guestMessage: input.message, state: input.state, history: conversationHistory(input.history),
    forcedIntent: input.forcedIntent ?? null,
    pendingAction: Object.hasOwn(actionDescriptions, input.state.phase) ? actionDescriptions[input.state.phase as keyof typeof actionDescriptions] : null,
    allowedPlans: input.choices.filter((decision) => outcomeEligible(input.state, decision.intent)).map((decision) => {
      const { actionDescription: _description, ...plan } = planFor(input, decision);
      void _description;
      return plan;
    }),
    actions: actionDescriptions,
    facts: Object.entries(runtimeFacts(input)).map(([id, fact]) => ({ id, value: fact.value })),
    repair: input.repair,
  };
}
export function inspectProposal(raw: unknown, input: ProviderInput): { proposal?: Proposal; decision?: Decision; review?: ReviewInput; issues: string[] } {
  const parsed = proposalSchema.safeParse(raw);
  if (!parsed.success) return { issues: ["invalid_schema"] };
  const proposal = parsed.data;
  const availableFacts = runtimeFacts(input);
  const decision = input.choices.find((choice) => choice.intent === proposal.intent);
  if (!decision || !outcomeEligible(input.state, proposal.intent)) return { issues: ["ineligible_intent"] };
  const plan = planFor(input, decision);
  const issues: string[] = [];
  if (!proposal.message.trim() || /[\u0000-\u0008]/u.test(proposal.message)) issues.push("empty_or_invalid_message");
  if (/\b(?:Gemini|Gradium|JSON|API|stack trace)\b/iu.test(proposal.message)) issues.push("internal_details");
  if (input.forcedIntent && proposal.intent !== input.forcedIntent) issues.push("intent_does_not_match_explicit_action");
  if (proposal.actionId !== plan.actionId) issues.push("unapproved_action");
  if (proposal.message.split(/\s+/u).length > 35 || (proposal.message.match(/[.!?](?:\s|$)/gu) ?? []).length > 2) issues.push("too_long_or_multiple_sentences");
  if (new Set(proposal.factIds).size !== proposal.factIds.length || proposal.factIds.some((id) => !Object.hasOwn(availableFacts, id))) issues.push("unknown_fact");
  if (proposal.guestEvidence !== null && (!proposal.guestEvidence.trim() || !input.message.toLocaleLowerCase().includes(proposal.guestEvidence.toLocaleLowerCase()))) issues.push("fabricated_guest_evidence");
  if (["yes", "no", "done", "still_broken", "fixed"].includes(proposal.intent) && !proposal.guestEvidence) issues.push("missing_guest_evidence");
  for (const id of ["wifi.network", "wifi.password"] as const) {
    if (proposal.message.toLocaleLowerCase().includes(facts[id].value.toLocaleLowerCase()) && !proposal.factIds.includes(id)) issues.push("undeclared_fact");
  }
  // No metadata or state is taken from generated prose. Only its reviewed wording.
  const conversational = ["greeting", "answer", "acknowledge", "clarify"].includes(proposal.intent);
  const quickReplies = conversational && input.state.phase !== "start"
    ? [{ id: "repeat", label: "Repeat step" }, { id: "human", label: "Get help" }] : decision.reply.quickReplies;
  const sourceIds = [...new Set([...(conversational ? [] : decision.reply.sourceIds), ...proposal.factIds.flatMap((id) => {
    const fact = availableFacts[id]; return fact?.source ? [fact.source] : [];
  })])];
  if (sourceIds.length > 4) issues.push("too_many_sources");
  return {
    proposal, issues,
    decision: { intent: proposal.intent, reply: { ...decision.reply, message: proposal.message, sourceIds, quickReplies } },
    review: {
      ticket: input.ticket, guestMessage: input.message, state: input.state, history: input.history, proposal, plan,
      facts: proposal.factIds.filter((id) => Object.hasOwn(availableFacts, id)).map((id) => ({ id, value: availableFacts[id].value })),
    },
  };
}
export function reviewIssues(raw: unknown): string[] {
  const parsed = reviewSchema.safeParse(raw);
  if (!parsed.success) return ["invalid_review"];
  return Object.entries(parsed.data).filter(([, passed]) => !passed).map(([name]) => name);
}
