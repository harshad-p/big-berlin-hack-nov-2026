import { z } from "zod";

export const replySchema = z.strictObject({
  kind: z.enum(["question", "instruction", "resolution_check", "handover", "urgent", "resolved", "fallback"]),
  message: z.string().min(1).max(1000),
  quickReplies: z.array(z.strictObject({ id: z.string(), label: z.string().max(30) })).max(4),
  sourceIds: z.array(z.string()).max(4),
  stepId: z.string().optional(),
});
export type SupportReply = z.infer<typeof replySchema>;
export const intents = ["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "urgent", "unknown"] as const;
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
export type ProviderInput = {
  message: string;
  state: SupportState;
  history: Message[];
  choices: Decision[];
};
export interface Reasoner { decide(input: ProviderInput): Promise<unknown> }
export type ChatView = {
  messages: Message[];
  revision: number;
  reply: SupportReply;
};
