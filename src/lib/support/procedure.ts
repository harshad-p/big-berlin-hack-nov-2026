import { apartment } from "./apartment";
import { decisionSchema, type ConversationContext, type Decision, type Intent, type Phase, type SupportReply, type SupportState } from "./types";

const help = { id: "human", label: "Get help" };
const buttons = (...items: string[]) => [...items.map((item) => {
  const [id, label] = item.split(":");
  return { id, label };
}), help];
const replies: Record<Phase, SupportReply> = {
  start: { kind: "question", message: "Hi, we’re Trinity, your stay assistants. What can we help you with?", quickReplies: buttons("wifi:Wi-Fi isn’t working"), sourceIds: [] },
  network: { kind: "question", message: "Can you see Courtyard-Guest in your device’s Wi-Fi settings?", quickReplies: buttons("yes:Yes", "no:No"), sourceIds: ["wifi.network"], stepId: "network" },
  connect: { kind: "instruction", message: "Please connect to Courtyard-Guest using the password in More details.", quickReplies: buttons("fixed:Fixed", "still_broken:Still broken"), sourceIds: ["wifi.network"], stepId: "connect" },
  power: { kind: "question", message: "Does the router beside the TV have a power light on?", quickReplies: buttons("yes:Light on", "no:Light off"), sourceIds: ["wifi.router"], stepId: "power" },
  switch: { kind: "instruction", message: "If the socket looks safe, please switch on the router’s wall socket.", quickReplies: buttons("fixed:Fixed", "still_broken:Still broken"), sourceIds: ["wifi.router"], stepId: "switch" },
  wifi_toggle: { kind: "instruction", message: "Please turn your device’s Wi-Fi off, then back on.", quickReplies: buttons("done:Done"), sourceIds: ["wifi.device"], stepId: "wifi_toggle" },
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
    case "connect": return intent === "done" ? "check" : intent === "still_broken" || intent === "no" ? "power" : null;
    case "power": return intent === "yes" ? "wifi_toggle" : intent === "no" ? "switch" : null;
    case "switch": return intent === "done" ? "check" : intent === "still_broken" || intent === "no" ? "handover" : null;
    case "wifi_toggle": return intent === "done" ? "check" : intent === "no" || intent === "still_broken" ? "handover" : null;
    case "check": {
      if (intent === "yes") return "resolved";
      if (intent === "still_broken" || intent === "no") {
        const origin = [...state.outcomes].reverse().find((outcome) => outcome.outcome === "done" && ["connect", "switch", "wifi_toggle"].includes(outcome.stepId));
        return origin?.stepId === "connect" ? "power" : "handover";
      }
      return null;
    }
    default: return null;
  }
}

const conversationOnly: Intent[] = ["greeting", "repeat", "echo", "clarify", "acknowledge", "goodbye", "answer"];
function reminder(reply: SupportReply): SupportReply {
  const { stepId: _step, ...content } = reply;
  void _step;
  return structuredClone(content);
}
export function replyFor(state: SupportState, intent: Intent, context: ConversationContext = {}): SupportReply {
  // Restating the problem is not another attempt or an answer to the pending
  // check. Keep its controls without re-recording the same step.
  if (intent === "wifi" && Object.hasOwn(replies, state.phase) && replies[state.phase].stepId) {
    return structuredClone(context.lastGuidance?.stepId === state.phase ? context.lastGuidance : replies[state.phase]);
  }
  if (state.phase !== "urgent") {
    const guidance = context.lastGuidance?.stepId === state.phase ? context.lastGuidance : replies[state.phase];
    if (intent === "answer") return { kind: "question", message: "What would you like to know about the apartment?", quickReplies: replies[state.phase].quickReplies, sourceIds: [] };
    if (intent === "repeat") {
      const previous = context.lastGuidance ?? guidance;
      if (previous.stepId && previous.stepId !== state.phase) return {
        ...reminder(previous), message: `Earlier I said: ${previous.message}`, quickReplies: replies[state.phase].quickReplies,
      };
      return reminder(guidance);
    }
    if (intent === "goodbye") return { kind: "farewell", message: "Take care. I’m here if you need help later.", quickReplies: [], sourceIds: [] };
    if (intent === "echo") return guidance.kind === "instruction"
      ? { kind: "question", message: "That’s the step I suggested. Have you tried it yet?", quickReplies: [{ id: "done", label: "I tried it" }, { id: "repeat", label: "Repeat step" }, help], sourceIds: [] }
      : reminder(guidance);
    if (intent === "clarify") return { kind: "question", message: "I may have misunderstood. Would you like me to repeat the last step?", quickReplies: [{ id: "repeat", label: "Repeat step" }, help], sourceIds: [] };
    if (intent === "acknowledge") return { kind: "question", message: state.phase !== "start" && guidance.kind === "instruction" ? "Take your time. Let me know how it goes." : "You’re welcome. I’m here when you’re ready.", quickReplies: guidance.quickReplies, sourceIds: [] };
  }
  if (intent === "greeting" && state.phase !== "urgent") {
    const active = replies[state.phase];
    const continuing = ["question", "instruction", "resolution_check"].includes(active.kind) && state.phase !== "start";
    return {
      kind: continuing ? active.kind : "question",
      message: state.phase === "start" ? "Hello! How can I help with your stay?"
        : continuing ? `Hello! ${active.message}` : "Hello! I’m here if you need anything else.",
      quickReplies: active.quickReplies, sourceIds: continuing ? active.sourceIds : [],
    };
  }
  const phase = target(state, intent);
  if (!phase) return unknownReply;
  const reply = phase === "check" && (state.phase === "switch" || state.phase === "connect")
    ? { ...replies.check, sourceIds: replies[state.phase].sourceIds } : replies[phase];
  if (reply.stepId && (state.attemptedStepIds.includes(reply.stepId) || state.attemptedStepIds.length >= apartment.maxSteps)) return replies.handover;
  return reply;
}

export function outcomeEligible(state: SupportState, intent: Intent): boolean {
  return !["yes", "no", "done", "still_broken", "fixed"].includes(intent) || target(state, intent) !== null;
}

export function choicesFor(state: SupportState, context: ConversationContext = {}): Decision[] {
  return (["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "urgent", "unknown", "greeting", "repeat", "echo", "clarify", "acknowledge", "goodbye", "answer"] as Intent[])
    .map((intent) => ({ intent, reply: replyFor(state, intent, context) }));
}

// Canonical fallback/fixture validation only. Natural model prose is checked by
// response-policy.ts and the independent review, never by exact message equality.
export function validateDecision(value: unknown, state: SupportState, context: ConversationContext = {}): Decision | null {
  const parsed = decisionSchema.safeParse(value);
  if (!parsed.success) return null;
  const decision = parsed.data;
  const expected = replyFor(state, decision.intent, context);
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
  if (decision.intent === "wifi" && replies[state.phase].stepId) return structuredClone(state);
  if (conversationOnly.includes(decision.intent) && state.phase !== "urgent") return structuredClone(state);
  const reply = decision.reply;
  const phase = reply.kind === "handover" ? "handover" : target(state, decision.intent) ?? state.phase;
  return {
    phase,
    attemptedStepIds: reply.stepId ? [...state.attemptedStepIds, reply.stepId] : [...state.attemptedStepIds],
    outcomes: state.phase !== "start" ? [...state.outcomes, { stepId: state.phase, outcome: decision.intent }] : [...state.outcomes],
  };
}

// Only affirmative hazard reports bypass contextual reasoning. Negated/definition
// mentions still go through the model and semantic review, never a guessed action.
const hazard = /\b(smoke|smoking|fire|burning|sparks?|gas (?:smell|leak)|smell (?:of )?gas|exposed wir\w*|electric shock|immediate danger|can[’']?t breathe)\b/giu;
export function urgentInput(text: string): boolean {
  return text.split(/[,;.!?]|\b(?:but|however|yet|and)\b/iu).some((clause) => {
    if (/^\s*(?:what (?:do you mean|does .* mean|is|are)|what if|if there (?:is|are)|how (?:do|can) i (?:check|tell))\b/iu.test(clause)) return false;
    return [...clause.matchAll(hazard)].some((match) => {
      if (/can[’']?t breathe/iu.test(match[0])) return true;
      const before = clause.slice(0, match.index).toLowerCase();
      // Do not suppress uncertainty or "not only": those can report real danger.
      const denied = /\b(?:no(?: signs? of)?|without|(?:do(?:n[’']t| not)|can(?:[’']t|not)) ?(?:see|smell|notice|detect)?|(?:is|are)(?:n[’']t| not))\s+(?:(?:any|a|the|visible|signs? of|smell of|smoke|sparks?|or)\s+)*$/iu.test(before);
      return !denied;
    });
  });
}
export function deniedHazardInput(text: string): boolean {
  return [...text.matchAll(hazard)].length > 0 && !urgentInput(text) && /\b(?:no|without|not|don[’']t|can[’']t|cannot|isn[’']t|aren[’']t)\b/iu.test(text);
}
export function repeatInput(text: string): boolean {
  return /^(?:(?:i[’']?m sorry|sorry)[,.]?\s*)?(?:(?:could|can|would) you\s+)?(?:please\s+)?(?:repeat (?:that|it|yourself|the last (?:step|reply))|say (?:that|it) again)(?:\s+please)?[.!?]*(?:\s+i (?:did(?:n[’']t| not)|could(?:n[’']t| not)) (?:get|hear|understand) (?:you|that|it)[.!?]*)?$/iu.test(text.trim());
}
export function humanInput(text: string): boolean {
  // Only unambiguous standalone requests bypass reasoning. Mixed or negated
  // requests go to Gemini with full context ("no human, just repeat" is not handover).
  return /^(?:(?:(?:i (?:want|need|would like)|can i (?:speak|talk) to|let me (?:speak|talk) to)\s+(?:a |the )?(?:human|person|operator|someone|support))|(?:human|operator)(?: please)?|get help|(?:please )?(?:contact|call) (?:my |the )?host)[.!?\s]*$/iu.test(text.trim());
}

// Match only a greeting, never swallow a problem that follows one.
export function greetingInput(text: string): boolean {
  return /^(?:hello|hi|hey|namaste|good morning|good afternoon|good evening)(?:[\s,]+(?:ramu(?:\s+ka{1,2}ka)?|there))?[\s.!?,]*$/iu.test(text.trim());
}

export function repeatsAssistant(text: string, reply: SupportReply): boolean {
  const normalize = (value: string) => value.toLocaleLowerCase("en").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return normalize(text) === normalize(reply.message);
}
