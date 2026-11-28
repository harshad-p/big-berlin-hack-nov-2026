import { randomUUID } from "node:crypto";
import { z } from "zod";
import { advance, choicesFor, humanInput, initialReply, initialState, providerFallback, replyFor, urgentInput, validateDecision } from "./procedure";
import type { ChatView, Decision, Intent, Message, Reasoner, SupportReply, SupportState } from "./types";

export const sendSchema = z.strictObject({
  requestId: z.uuid(),
  revision: z.number().int().nonnegative(),
  message: z.string().trim().min(1).max(1000),
  channel: z.enum(["text", "voice"]).optional(),
  quickReplyId: z.enum(["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "retry"]).optional(),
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
    // Safety and explicit human requests work even without a provider/key.
    const direct: Intent | undefined = urgentInput(message) || session.state.phase === "urgent" ? "urgent"
      : humanInput(message) ? "human" : input.quickReplyId !== "retry" ? input.quickReplyId : undefined;
    if (direct) decision = { intent: direct, reply: replyFor(session.state, direct) };
    else {
      try {
        decision = validateDecision(await this.provider.decide({ message, state: structuredClone(session.state), history: session.messages.slice(-20), choices: choicesFor(session.state) }), session.state);
      } catch {
        // Never expose provider errors, credentials, or unvalidated model text.
      }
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

  private view(session: Session): ChatView {
    return structuredClone({ messages: session.messages, reply: session.reply, revision: session.revision });
  }
  private prune() {
    for (const [id, session] of this.sessions) if (!session.busy && this.now() - session.touched > 60 * 60_000) this.sessions.delete(id);
  }
}
