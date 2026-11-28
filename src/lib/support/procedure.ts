import { apartment } from "./apartment";
import { decisionSchema, type Decision, type Intent, type Phase, type SupportReply, type SupportState } from "./types";

const help = { id: "human", label: "Get help" };
const buttons = (...items: string[]) => [...items.map((item) => {
  const [id, label] = item.split(":");
  return { id, label };
}), help];
const replies: Record<Phase, SupportReply> = {
  start: { kind: "question", message: "What can I help you with?", quickReplies: buttons("wifi:Wi-Fi isn’t working"), sourceIds: [] },
  network: { kind: "question", message: "Can you see Courtyard-Guest in your device’s Wi-Fi settings?", quickReplies: buttons("yes:Yes", "no:No"), sourceIds: ["wifi.network"], stepId: "network" },
  connect: { kind: "instruction", message: "Please connect to Courtyard-Guest using the password in More details.", quickReplies: buttons("fixed:Fixed", "still_broken:Still broken"), sourceIds: ["wifi.network"], stepId: "connect" },
  power: { kind: "question", message: "Does the router beside the TV have a power light on?", quickReplies: buttons("yes:Light on", "no:Light off"), sourceIds: ["wifi.router"], stepId: "power" },
  switch: { kind: "instruction", message: "If the socket looks safe, please switch on the router’s wall socket.", quickReplies: buttons("fixed:Fixed", "still_broken:Still broken"), sourceIds: ["wifi.router"], stepId: "switch" },
  wifi_off: { kind: "instruction", message: "Please turn off Wi-Fi on your device.", quickReplies: buttons("done:Done"), sourceIds: ["wifi.device"], stepId: "wifi_off" },
  wifi_on: { kind: "instruction", message: "Please turn Wi-Fi back on on your device.", quickReplies: buttons("done:Done"), sourceIds: ["wifi.device"], stepId: "wifi_on" },
  check: { kind: "resolution_check", message: "Is the Wi-Fi working now?", quickReplies: buttons("fixed:Fixed", "still_broken:Still broken"), sourceIds: ["wifi.device"], stepId: "check" },
  handover: { kind: "handover", message: "No request has been sent. Please use the host contact in your booking confirmation.", quickReplies: [{ id: "fixed", label: "It’s fixed now" }], sourceIds: ["support.contact"] },
  urgent: { kind: "urgent", message: "Move to a safe place and call 112 if there’s immediate danger. No one has been contacted through this chat.", quickReplies: [], sourceIds: ["safety.urgent"] },
  resolved: { kind: "resolved", message: "Thanks for confirming the Wi-Fi is working. This demo chat has recorded your confirmation.", quickReplies: buttons("still_broken:Problem returned"), sourceIds: [] },
};
export const initialReply = replies.start;
export const initialState = (): SupportState => ({ phase: "start", attemptedStepIds: [], outcomes: [] });
export const providerFallback: SupportReply = {
  kind: "fallback", message: "I can’t get a safe reply right now. Please try again.",
  quickReplies: [{ id: "retry", label: "Try again" }, help], sourceIds: [],
};
export const unknownReply: SupportReply = {
  kind: "question", message: "I only have Wi-Fi guidance for this apartment. Would you like the host contact?",
  quickReplies: [help], sourceIds: ["support.contact"],
};

function target(state: SupportState, intent: Intent): Phase | null {
  if (intent === "urgent") return "urgent";
  // Do not resume equipment checks after an urgent report in this session.
  if (state.phase === "urgent") return "urgent";
  if (intent === "human") return "handover";
  if (intent === "fixed" && state.phase !== "start") return "resolved";
  if (state.phase === "resolved" && (intent === "still_broken" || intent === "wifi")) return "handover";
  if (intent === "unknown") return null;
  switch (state.phase) {
    case "start": return intent === "wifi" ? "network" : null;
    case "network": return intent === "yes" ? "connect" : intent === "no" ? "power" : null;
    case "connect": return intent === "still_broken" || intent === "no" ? "power" : null;
    case "power": return intent === "yes" ? "wifi_off" : intent === "no" ? "switch" : null;
    case "switch": return intent === "still_broken" || intent === "no" ? "handover" : null;
    case "wifi_off": return intent === "done" ? "wifi_on" : intent === "no" || intent === "still_broken" ? "handover" : null;
    case "wifi_on": return intent === "done" ? "check" : intent === "no" || intent === "still_broken" ? "handover" : null;
    case "check": return intent === "still_broken" || intent === "no" ? "handover" : intent === "yes" ? "resolved" : null;
    default: return null;
  }
}

export function replyFor(state: SupportState, intent: Intent): SupportReply {
  const phase = target(state, intent);
  if (!phase) return unknownReply;
  const reply = replies[phase];
  if (reply.stepId && (state.attemptedStepIds.includes(reply.stepId) || state.attemptedStepIds.length >= apartment.maxSteps)) return replies.handover;
  return reply;
}

export function choicesFor(state: SupportState): Decision[] {
  return (["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "urgent", "unknown"] as Intent[])
    .map((intent) => ({ intent, reply: replyFor(state, intent) }));
}

export function validateDecision(value: unknown, state: SupportState): Decision | null {
  const parsed = decisionSchema.safeParse(value);
  if (!parsed.success) return null;
  const decision = parsed.data;
  const expected = replyFor(state, decision.intent);
  const reply = decision.reply;
  // Source IDs alone do not establish grounding. Only exact approved messages,
  // buttons, evidence, and currently eligible steps can reach a guest.
  if (reply.message.split(/\s+/u).length > 35 || (reply.message.match(/[.!?](?:\s|$)/gu) ?? []).length > 2) return null;
  if (reply.kind !== expected.kind || reply.message !== expected.message || reply.stepId !== expected.stepId ||
      JSON.stringify(reply.quickReplies) !== JSON.stringify(expected.quickReplies) ||
      JSON.stringify(reply.sourceIds) !== JSON.stringify(expected.sourceIds)) return null;
  return decision;
}

export function advance(state: SupportState, decision: Decision): SupportState {
  const reply = decision.reply;
  const phase = reply.kind === "handover" ? "handover" : target(state, decision.intent) ?? state.phase;
  return {
    phase,
    attemptedStepIds: reply.stepId ? [...state.attemptedStepIds, reply.stepId] : [...state.attemptedStepIds],
    outcomes: state.phase !== "start" ? [...state.outcomes, { stepId: state.phase, outcome: decision.intent }] : [...state.outcomes],
  };
}

export function urgentInput(text: string): boolean {
  return /\b(smoke|smoking|fire|burning|sparks?|gas (?:smell|leak)|smell (?:of )?gas|exposed wir\w*|electric shock|immediate danger|can[’']?t breathe)\b/iu.test(text);
}
export function humanInput(text: string): boolean {
  return /\b(human|person|operator|contact (?:my |the )?host|get help|speak to (?:someone|support)|call (?:my |the )?host)\b/iu.test(text);
}
