import { z } from "zod";
export const scopeSchema = z.strictObject({ apartmentId: z.string().min(1), providerId: z.string().min(1), areaId: z.string().min(1) });
export type OutageScope = z.infer<typeof scopeSchema>;
export const sourceSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/), baseUrl: z.url().refine((url) => new URL(url).protocol === "https:"),
  providerId: z.string().min(1), areaId: z.string().min(1), componentIds: z.array(z.string().min(1)).min(1),
  allowAutoClose: z.boolean().default(false),
});
export type OutageSource = z.infer<typeof sourceSchema>;
export const automationConfigSchema = z.strictObject({
  demoMode: z.boolean().default(false),
  scopes: z.array(scopeSchema).max(100), sources: z.array(sourceSchema).max(5),
  graceMs: z.number().int().min(0).max(86_400_000).default(3_600_000),
  pollMs: z.number().int().min(1000).max(600_000).default(60_000),
}).refine((c) => c.demoMode || (c.graceMs >= 60_000 && c.pollMs >= 30_000), "Fast timing requires explicit fictional demo mode")
  .refine((c) => new Set(c.sources.map((s) => s.id)).size === c.sources.length && new Set(c.scopes.map((s) => s.apartmentId)).size === c.scopes.length, "Duplicate configuration IDs");
export type AutomationConfig = z.infer<typeof automationConfigSchema>;
export type OutageReport = {
  key: string; sourceId: string; externalId: string; providerId: string; areaId: string;
  title: string; detail: string; status: "active" | "recovered"; startedAt: number; updatedAt: number;
  recoveredAt: number | null; observedAt: number; allowAutoClose: boolean; url: string;
};
export type SourceCheck = { at: number; ok: boolean; reportKeys: string[]; expiresAt?: number };
export const groupingSchema = z.strictObject({
  category: z.enum(["upstream_internet", "local_wifi", "other", "uncertain"]),
  reportKey: z.string().nullable(), peerTicketId: z.string().nullable(),
  confidence: z.number().min(0).max(1), reason: z.string().min(1).max(240),
  evidence: z.string().min(1).max(1000),
});
export type Grouping = z.infer<typeof groupingSchema>;
export type GroupingCase = { id: string; version: number; createdAt: number; scope: OutageScope; guestNeed: string; guestMessages: string[] };
export type GroupingInput = { ticket: GroupingCase; peers: GroupingCase[]; reports: OutageReport[] };
export interface IncidentGrouper { group(input: GroupingInput, signal?: AbortSignal): Promise<unknown> }
export interface OutageFeed { read(source: OutageSource, now: number, signal?: AbortSignal): Promise<OutageReport[]> }
export type GroupingAssessment = Grouping & { fingerprint: string; at: number };
export type AutomationData = {
  reports: Record<string, OutageReport>; checks: Record<string, SourceCheck>;
  assessments: Record<string, GroupingAssessment>;
};
export const emptyAutomation = (): AutomationData => ({ reports: {}, checks: {}, assessments: {} });
