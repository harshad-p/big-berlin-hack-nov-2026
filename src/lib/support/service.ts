import { randomUUID } from "node:crypto";
import { z } from "zod";
import { MemorySupportStore, type SupportStore, type SavedSession, type Ticket } from "./store";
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
type Session = SavedSession & {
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
  constructor(public readonly code: "expired" | "busy" | "stale" | "invalid" | "limit" | "unavailable", public readonly safetyReply?: string) { super(code); }
}

export class SupportService {
  private sessions = new Map<string, Session>();
  private tickets: Record<string, Ticket>;
  constructor(private provider: Reasoner, private now: () => number = Date.now, private store: SupportStore = new MemorySupportStore()) {
    const data = store.load();
    this.tickets = data.tickets;
    for (const [id, saved] of Object.entries(data.sessions)) this.sessions.set(id, { ...saved, requests: new Map(), busy: false });
  }

  private commit(id?: string, session?: Session, tickets = this.tickets) {
    const sessions: Record<string, SavedSession> = {};
    for (const [key, value] of this.sessions) {
      const { requests: _requests, busy: _busy, ...saved } = key === id && session ? session : value;
      void _requests; void _busy;
      sessions[key] = saved;
    }
    if (id && session && !sessions[id]) {
      const { requests: _requests, busy: _busy, ...saved } = session;
      void _requests; void _busy; sessions[id] = saved;
    }
    this.store.save({ schema: 1, sessions, tickets });
    this.tickets = tickets;
    if (id && session) this.sessions.set(id, session);
  }

  private ticketFor(id: string, session: Session, tickets = this.tickets) {
    return Object.values(tickets).find((ticket) => ticket.sessionId === id && ticket.stayId === session.stayId && ticket.apartmentId === session.apartmentId);
  }

  operatorTickets() {
    return structuredClone(Object.values(this.tickets).sort((a, b) => b.updatedAt - a.updatedAt).map((ticket) => ({ ...ticket, messages: this.sessions.get(ticket.sessionId)?.messages ?? [] })));
  }

  updateTicket(raw: unknown) {
    const input = z.strictObject({ id: z.uuid(), version: z.number().int().positive(), owner: z.string().trim().min(1).max(60), status: z.enum(["in_progress", "awaiting_guest"]) }).safeParse(raw);
    if (!input.success) throw new ChatError("invalid");
    const current = this.tickets[input.data.id];
    if (!current) throw new ChatError("invalid");
    if (current.version !== input.data.version) throw new ChatError("stale");
    if (current.status === "resolved" || (input.data.status === "awaiting_guest" && current.status === "open")) throw new ChatError("invalid");
    const ticket = structuredClone(current);
    ticket.owner = input.data.owner; ticket.status = input.data.status; ticket.version++; ticket.updatedAt = this.now();
    ticket.events.push({ at: ticket.updatedAt, actor: "operator", status: ticket.status, owner: ticket.owner });
    this.commit(undefined, undefined, { ...this.tickets, [ticket.id]: ticket });
    return structuredClone(ticket);
  }

  open(id?: string): { id: string; view: ChatView } {
    this.prune();
    if (id && this.sessions.has(id)) {
      const session = this.sessions.get(id)!;
      session.touched = this.now();
      return { id, view: this.view(session, id) };
    }
    if (this.sessions.size >= 500) throw new ChatError("limit");
    const newId = randomUUID();
    const session: Session = {
      state: initialState(), messages: [{ id: randomUUID(), role: "assistant", text: initialReply.message, reply: initialReply }],
      reply: initialReply, revision: 0, lastMessage: "", touched: this.now(), requests: new Map(), busy: false,
      stayId: "demo-stay-courtyard", apartmentId: "demo-apartment-courtyard", receipts: {},
    };
    this.commit(newId, session);
    return { id: newId, view: this.view(session, newId) };
  }

  refreshReasoner(provider: Reasoner) { this.provider = provider; }

  read(id: string): ChatView {
    this.prune();
    const session = this.sessions.get(id);
    if (!session) throw new ChatError("expired");
    return this.view(session, id);
  }

  send(id: string, raw: unknown): Promise<ChatView> {
    const parsed = sendSchema.safeParse(raw);
    if (!parsed.success) return Promise.reject(new ChatError("invalid"));
    this.prune();
    const session = this.sessions.get(id);
    if (!session) return Promise.reject(new ChatError("expired"));
    const input = parsed.data;
    const fingerprint = JSON.stringify(input);
    const receipt = session.receipts[input.requestId];
    if (receipt) return receipt.fingerprint === fingerprint ? Promise.resolve(structuredClone(receipt.view)) : Promise.reject(new ChatError("invalid"));
    const previous = session.requests.get(input.requestId);
    if (previous) return previous.fingerprint === fingerprint ? previous.result : Promise.reject(new ChatError("invalid"));
    if (session.busy) return Promise.reject(new ChatError("busy"));
    if (input.revision !== session.revision) return Promise.reject(new ChatError("stale"));
    if (session.revision >= 100) return Promise.reject(new ChatError("limit"));
    if (input.quickReplyId && !session.reply.quickReplies.some((button) => button.id === input.quickReplyId && button.label === input.message)) return Promise.reject(new ChatError("invalid"));
    session.busy = true;
    session.touched = this.now();
    const result = this.run(id, session, input).catch((error) => {
      session.requests.delete(input.requestId); throw error;
    }).finally(() => { session.busy = false; const current = this.sessions.get(id); if (current) current.busy = false; });
    session.requests.set(input.requestId, { fingerprint, result });
    return result;
  }

  private async run(id: string, original: Session, input: SendInput): Promise<ChatView> {
    const { requests, ...saved } = original;
    const session: Session = { ...structuredClone(saved), requests };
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
        choices: choicesFor(session.state, context), ticket: this.view(session, id).ticket, ...(forcedIntent ? { forcedIntent } : {}),
      };
      try { decision = await this.naturalReply(providerInput); } catch { /* Fail closed; no raw provider output reaches a guest. */ }
      // An explicitly offered button can still execute its already validated
      // transition when authoring is unavailable. Free text never guesses an action.
      if (!decision && forcedIntent === "human") decision = { intent: "human", reply: replyFor(session.state, "human", context) };
      if (!decision && input.quickReplyId && input.quickReplyId !== "retry") decision = { intent: input.quickReplyId, reply: replyFor(session.state, input.quickReplyId, context) };
    }
    let reply = decision?.reply ?? providerFallback;
    if (decision) session.state = advance(session.state, decision);
    const tickets = structuredClone(this.tickets);
    let ticket = this.ticketFor(id, session, tickets);
    if (!ticket && ["handover", "urgent"].includes(reply.kind)) {
      // Use the reported problem, not an earlier greeting, as handover context.
      const reportedProblem = session.messages.find((item, index) => item.role === "guest" && session.messages[index + 1]?.reply?.stepId === "network")?.text;
      ticket = {
        id: randomUUID(), sessionId: id, stayId: session.stayId, apartmentId: session.apartmentId,
        summary: session.state.attemptedStepIds.length ? "Unresolved Wi-Fi issue" : input.message,
        guestNeed: reply.kind === "urgent" ? input.message : reportedProblem ?? input.message, urgent: reply.kind === "urgent", attemptedStepIds: [], outcomes: [],
        status: "open", owner: null, version: 0, createdAt: this.now(), updatedAt: this.now(), events: [],
      };
      tickets[ticket.id] = ticket;
    }
    if (ticket) {
      const previousStatus = ticket.status;
      if (session.state.phase === "resolved" && original.state.phase !== "resolved") ticket.status = "resolved";
      else if (ticket.status === "resolved" && ["handover", "urgent"].includes(session.state.phase)) ticket.status = "open";
      ticket.urgent ||= reply.kind === "urgent";
      ticket.attemptedStepIds = [...session.state.attemptedStepIds]; ticket.outcomes = structuredClone(session.state.outcomes);
      ticket.updatedAt = this.now(); ticket.version++;
      if (!ticket.events.length || previousStatus !== ticket.status) ticket.events.push({ at: ticket.updatedAt, actor: "guest", status: ticket.status, owner: ticket.owner });
      if (reply.kind === "handover") reply = { ...reply, message: "Your request is saved in the demo support inbox with our conversation. No host has been contacted.", quickReplies: [{ id: "fixed", label: "It’s fixed now" }] };
      if (ticket.status !== "resolved" && !["urgent", "farewell"].includes(reply.kind) && !reply.quickReplies.some((item) => item.id === "fixed")) {
        reply = { ...reply, quickReplies: [...reply.quickReplies.slice(0, 3), { id: "fixed", label: "It’s fixed now" }] };
      }
      if (reply.kind === "resolved") reply = { ...reply, message: "Thanks for confirming it’s fixed. Your support request is now marked resolved." };
    }
    session.messages.push(
      { id: randomUUID(), role: "guest", text: input.message, channel: input.channel ?? "text" },
      { id: randomUUID(), role: "assistant", text: reply.message, reply },
    );
    session.reply = reply;
    session.lastMessage = message;
    session.revision += 1;
    session.touched = this.now();
    const view = this.view(session, id, tickets);
    session.receipts[input.requestId] = { fingerprint: JSON.stringify(input), view: structuredClone(view) };
    try { this.commit(id, session, tickets); }
    catch {
      throw new ChatError("unavailable", reply.kind === "urgent" ? reply.message : undefined);
    }
    return view;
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

  private view(session: Session, id?: string, tickets = this.tickets): ChatView {
    const ticket = id ? this.ticketFor(id, session, tickets) : undefined;
    return structuredClone({ messages: session.messages, reply: session.reply, revision: session.revision,
      ...(ticket ? { ticket: { id: ticket.id, status: ticket.status, owner: ticket.owner } } : {}) });
  }
  private prune() {
    for (const [id, session] of this.sessions) if (!session.busy && !this.ticketFor(id, session) && this.now() - session.touched > 60 * 60_000) this.sessions.delete(id);
  }
}
