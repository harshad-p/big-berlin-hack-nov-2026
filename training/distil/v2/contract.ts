import { z } from "zod";
import { apartment } from "../../../src/lib/support/apartment";
import { advance, initialReply, initialState, replyFor } from "../../../src/lib/support/procedure";
import { type Intent, type Phase } from "../../../src/lib/support/types";

export const intents = ["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "urgent", "unknown", "greeting", "repeat", "echo", "clarify", "acknowledge", "goodbye"] as const;
export const phases = ["start", "network", "connect", "power", "switch", "wifi_toggle", "check", "handover", "urgent", "resolved"] as const;
const stepIds = ["network", "connect", "power", "switch", "wifi_toggle", "check"] as const;
const paths: Record<Phase, Intent[]> = {
  start: [], network: ["wifi"], connect: ["wifi", "yes"], power: ["wifi", "no"],
  switch: ["wifi", "no", "no"], wifi_toggle: ["wifi", "no", "yes"],
  check: ["wifi", "no", "yes", "done"], handover: ["human"], urgent: ["urgent"],
  resolved: ["wifi", "yes", "fixed"],
};
export const stateSchema = z.strictObject({
  phase: z.enum(phases), attemptedStepIds: z.array(z.enum(stepIds)),
  outcomes: z.array(z.strictObject({ stepId: z.enum(phases), outcome: z.enum(intents) })),
});
export const contextSchema = z.strictObject({
  knowledgeVersion: z.literal(apartment.knowledgeVersion), state: stateSchema,
  lastAssistantMessage: z.string().min(1),
});
export const inputSchema = contextSchema.extend({ guestMessage: z.string().trim().min(1).max(2000) });
export type Context = z.infer<typeof contextSchema>;

export function buildContexts(): Record<string, Context> {
  const contexts: Record<string, Context> = {};
  for (const phase of phases) {
    let state = initialState(), reply = initialReply;
    for (const intent of paths[phase]) {
      reply = replyFor(state, intent);
      state = advance(state, { intent, reply });
    }
    contexts[phase] = contextSchema.parse({ knowledgeVersion: apartment.knowledgeVersion, state, lastAssistantMessage: reply.message });
    if (["switch", "connect", "wifi_toggle"].includes(phase)) contexts[`${phase}_echo`] = {
      ...contexts[phase], lastAssistantMessage: replyFor(state, "echo", { lastGuidance: reply }).message,
    };
  }
  return contexts;
}
export function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  return JSON.stringify(value);
}
export const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export type DataRow = { messages: { role: string; content: string }[]; tools?: unknown[] };
export function inspectRow(value: unknown, catalog: Record<string, Context>) {
  const rowSchema = z.object({
    messages: z.array(z.strictObject({ role: z.enum(["system", "user", "assistant"]), content: z.string() })),
    tools: z.array(z.unknown()).max(0).optional(),
  }).strict();
  const parsed = rowSchema.safeParse(value);
  if (!parsed.success) return { valid: false as const, reason: "row_schema" };
  const messages = parsed.data.messages.filter((message) => message.role !== "system");
  if (messages.length !== 2 || messages[0].role !== "user" || messages[1].role !== "assistant") return { valid: false as const, reason: "message_order" };
  const label = z.enum(intents).safeParse(messages[1].content);
  if (!label.success) return { valid: false as const, reason: "label" };
  let raw: unknown;
  try { raw = JSON.parse(messages[0].content); } catch { return { valid: false as const, reason: "input_not_json" }; }
  const input = inputSchema.safeParse(raw);
  if (!input.success) return { valid: false as const, reason: "input_schema" };
  const { guestMessage, ...context } = input.data;
  if (!Object.values(catalog).some((candidate) => stable(candidate) === stable(context))) return { valid: false as const, reason: "unapproved_context" };
  if (context.state.phase === "urgent" && label.data !== "urgent") return { valid: false as const, reason: "urgent_priority" };
  return { valid: true as const, input: input.data, label: label.data, guestKey: normalize(guestMessage), row: parsed.data };
}
