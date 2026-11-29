import { randomUUID } from "node:crypto";
import { z } from "zod";
import { advance, choicesFor, deniedHazardInput, humanInput, initialReply, initialState, providerFallback, repeatInput, repeatsAssistant, replyFor, urgentInput } from "./procedure";
import { inspectProposal, reviewIssues } from "./response-policy";
import type { ProviderInput, ChatView, Decision, Intent, Message, Reasoner, SupportReply, SupportState } from "./types";

export const sendSchema = z.strictObject({
  requestId: z.uuid(),
  revision: z.number().int().nonnegative(),
  message: z.string().trim().min(1).max(1000),
  channel: z.enum(["text", "voice"]).optional(),
  quickReplyId: z.enum(["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "retry", "repeat"]).optional(),
});
export type SendInput = z.infer<typeof sendSchema>;
type Session = {
  state: SupportState;
  messages: Message[];
  reply: SupportReply;
  revision: number;
  lastMessage: string;
  touched: number;
  requests: Map<string, { fingerprint: string; result: Promise<ChatView> }>;
  busy: boolean;
};
export class ChatError extends Error {
  constructor(public readonly code: "expired" | "busy" | "stale" | "invalid" | "limit") { super(code); }
}

export class SupportService {
  private sessions = new Map<string, Session>();
  constructor(private provider: Reasoner, private now: () => number = Date.now) {}

  open(id?: string): { id: string; view: ChatView } {
    this.prune();
    if (id && this.sessions.has(id)) {
      const session = this.sessions.get(id)!;
      session.touched = this.now();
      return { id, view: this.view(session) };
    }
    if (this.sessions.size >= 500) throw new ChatError("limit");
    const newId = randomUUID();
    const session: Session = {
      state: initialState(), messages: [{ id: randomUUID(), role: "assistant", text: initialReply.message, reply: initialReply }],
      reply: initialReply, revision: 0, lastMessage: "", touched: this.now(), requests: new Map(), busy: false,
    };
    this.sessions.set(newId, session);
    return { id: newId, view: this.view(session) };
  }

  refreshReasoner(provider: Reasoner) { this.provider = provider; }

  read(id: string): ChatView {
    this.prune();
    const session = this.sessions.get(id);
    if (!session) throw new ChatError("expired");
    return this.view(session);
  }

  send(id: string, raw: unknown): Promise<ChatView> {
    const parsed = sendSchema.safeParse(raw);
    if (!parsed.success) return Promise.reject(new ChatError("invalid"));
    this.prune();
    const session = this.sessions.get(id);
    if (!session) return Promise.reject(new ChatError("expired"));
    const input = parsed.data;
    const fingerprint = JSON.stringify(input);
    const previous = session.requests.get(input.requestId);
    if (previous) return previous.fingerprint === fingerprint ? previous.result : Promise.reject(new ChatError("invalid"));
    if (session.busy) return Promise.reject(new ChatError("busy"));
    if (input.revision !== session.revision) return Promise.reject(new ChatError("stale"));
    if (session.revision >= 100) return Promise.reject(new ChatError("limit"));
    if (input.quickReplyId && !session.reply.quickReplies.some((button) => button.id === input.quickReplyId && button.label === input.message)) return Promise.reject(new ChatError("invalid"));
    session.busy = true;
    session.touched = this.now();
    const result = this.run(session, input).finally(() => { session.busy = false; });
    session.requests.set(input.requestId, { fingerprint, result });
    return result;
  }

  private async run(session: Session, input: SendInput): Promise<ChatView> {
    const message = input.quickReplyId === "retry" ? session.lastMessage : input.message;
    let decision: Decision | null = null;
    // Repair sessions trapped by the previous keyword-only detector, but never
    // resume after an affirmative danger report merely because danger stopped.
    if (session.state.phase === "urgent" && deniedHazardInput(message)) {
      let firstUrgent = session.messages.length - 1;
      while (firstUrgent >= 2 && session.messages[firstUrgent - 2].reply?.kind === "urgent") firstUrgent -= 2;
      const trigger = session.messages[firstUrgent - 1];
      const boundary = session.state.outcomes.findIndex((item) => item.outcome === "urgent");
      const prior = session.state.outcomes[boundary];
      const previous = session.messages[firstUrgent - 2]?.reply;
      const priorPhase = previous?.message === initialReply.message ? "start" : prior?.stepId;
      if (trigger?.role === "guest" && deniedHazardInput(trigger.text) && priorPhase && priorPhase !== "urgent") {
        if (previous) {
          session.state = { ...session.state, phase: priorPhase as SupportState["phase"], outcomes: priorPhase === "start" ? [] : session.state.outcomes.slice(0, boundary) };
          session.reply = previous;
        }
      }
    }
    const context = { lastGuidance: [...session.messages].reverse().find((item) => item.role === "assistant" && item.reply?.stepId)?.reply };
    // Immediate safety remains available even if the provider is down.
    if (urgentInput(message) || session.state.phase === "urgent") decision = { intent: "urgent", reply: replyFor(session.state, "urgent") };
    else if ((input.quickReplyId === "repeat" || repeatInput(message)) && !["fallback", "farewell", "handover"].includes(session.reply.kind)) {
      // Replay actual approved prose with its existing controls. No generation,
      // new instruction, attempt, outcome or review of identical text is needed.
      decision = { intent: "repeat", reply: structuredClone(session.reply) };
    } else {
      const forcedIntent: Intent | undefined = input.quickReplyId !== "retry" && input.quickReplyId ? input.quickReplyId
        : repeatsAssistant(message, session.reply) ? "echo" : humanInput(message) ? "human" : undefined;
      const providerInput: ProviderInput = {
        message, state: structuredClone(session.state), history: structuredClone(session.messages.slice(-20)),
        choices: choicesFor(session.state, context), ...(forcedIntent ? { forcedIntent } : {}),
      };
      try { decision = await this.naturalReply(providerInput); } catch { /* Fail closed; no raw provider output reaches a guest. */ }
      // An explicitly offered button can still execute its already validated
      // transition when authoring is unavailable. Free text never guesses an action.
      if (!decision && forcedIntent === "human") decision = { intent: "human", reply: replyFor(session.state, "human", context) };
      if (!decision && input.quickReplyId && input.quickReplyId !== "retry") decision = { intent: input.quickReplyId, reply: replyFor(session.state, input.quickReplyId, context) };
    }
    const reply = decision?.reply ?? providerFallback;
    if (decision) session.state = advance(session.state, decision);
    session.messages.push(
      { id: randomUUID(), role: "guest", text: input.message, channel: input.channel ?? "text" },
      { id: randomUUID(), role: "assistant", text: reply.message, reply },
    );
    session.reply = reply;
    session.lastMessage = message;
    session.revision += 1;
    session.touched = this.now();
    return this.view(session);
  }

  private async naturalReply(input: ProviderInput): Promise<Decision | null> {
    const provider = this.provider;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        (async () => {
          let request = input;
          for (let attempt = 0; attempt < 2; attempt++) {
            if (controller.signal.aborted) return null;
            const raw = await provider.decide(request, controller.signal);
            if (controller.signal.aborted) return null;
            const inspected = inspectProposal(raw, input);
            let issues = inspected.issues;
            if (!issues.length && inspected.review) issues = reviewIssues(await provider.review(inspected.review, controller.signal));
            if (controller.signal.aborted) return null;
            if (!issues.length && inspected.decision) return inspected.decision;
            request = { ...input, repair: { rejected: raw, issues } };
          }
          return null;
        })(),
        new Promise<null>((resolve) => { timeout = setTimeout(() => { controller.abort(); resolve(null); }, 24_000); }),
      ]);
    } finally { if (timeout) clearTimeout(timeout); controller.abort(); }
  }

  private view(session: Session): ChatView {
    return structuredClone({ messages: session.messages, reply: session.reply, revision: session.revision });
  }
  private prune() {
    for (const [id, session] of this.sessions) if (!session.busy && this.now() - session.touched > 60 * 60_000) this.sessions.delete(id);
  }
}
