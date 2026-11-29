import { z } from "zod";

export const replySchema = z.strictObject({
  kind: z.enum(["question", "instruction", "resolution_check", "handover", "urgent", "resolved", "fallback", "farewell"]),
  message: z.string().min(1).max(1000),
  quickReplies: z.array(z.strictObject({ id: z.string(), label: z.string().max(30) })).max(4),
  sourceIds: z.array(z.string()).max(4),
  stepId: z.string().optional(),
});
export type SupportReply = z.infer<typeof replySchema>;
export const intents = ["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "urgent", "unknown", "greeting", "repeat", "echo", "clarify", "acknowledge", "goodbye", "answer"] as const;
export type Intent = typeof intents[number];
export const decisionSchema = z.strictObject({ intent: z.enum(intents), reply: replySchema });
export type Decision = z.infer<typeof decisionSchema>;
export type Phase = "start" | "network" | "connect" | "power" | "switch" | "wifi_toggle" | "check" | "handover" | "urgent" | "resolved";
export type Message = { id: string; role: "guest" | "assistant"; text: string; channel?: "text" | "voice"; reply?: SupportReply };
export type SupportState = {
  phase: Phase;
  attemptedStepIds: string[];
  outcomes: { stepId: string; outcome: Intent }[];
};
export type ConversationContext = { lastGuidance?: SupportReply };
export type ProviderInput = {
  message: string;
  ticket?: ChatView["ticket"];
  state: SupportState;
  history: Message[];
  choices: Decision[];
  forcedIntent?: Intent;
  repair?: { rejected: unknown; issues: string[] };
};
export interface Reasoner {
  decide(input: ProviderInput, signal?: AbortSignal): Promise<unknown>;
  review(input: ReviewInput, signal?: AbortSignal): Promise<unknown>;
}
export type ChatView = {
  ticket?: { id: string; status: import("./store").TicketStatus; owner: string | null;
    autoCloseAt?: number;
    incident?: { id: string; status: import("./incidents").Incident["status"]; version: number; message: string } };
  messages: Message[];
  revision: number;
  reply: SupportReply;
};

export const proposalSchema = z.strictObject({
  intent: z.enum(intents),
  message: z.string().min(1).max(1000),
  actionId: z.enum(["network", "connect", "power", "switch", "wifi_toggle", "check"]).nullable(),
  factIds: z.array(z.string().max(80)).max(12),
  guestEvidence: z.string().max(1000).nullable(),
});
export type Proposal = z.infer<typeof proposalSchema>;
export const reviewSchema = z.strictObject({
  intentSupported: z.boolean(), factsSupported: z.boolean(), actionSupported: z.boolean(),
  claimsSupported: z.boolean(), oneStep: z.boolean(),
});
export type Review = z.infer<typeof reviewSchema>;
export type ReviewInput = {
  ticket?: ChatView["ticket"];
  guestMessage: string; state: SupportState; history: Message[]; proposal: Proposal;
  plan: { intent: Intent; goal: string; actionId: Proposal["actionId"]; actionDescription: string | null; historical: boolean };
  facts: { id: string; value: string }[];
};
