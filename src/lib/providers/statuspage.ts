import { z } from "zod";
import type { OutageFeed, OutageReport, OutageSource } from "../outages/types";
const date = z.iso.datetime({ offset: true });
const incidentSchema = z.object({
  id: z.string().min(1).max(100), name: z.string().max(1000),
  status: z.enum(["investigating", "identified", "monitoring", "resolved", "postmortem"]),
  created_at: date, started_at: date.nullable().optional(), updated_at: date, resolved_at: date.nullable().optional(),
  components: z.array(z.object({ id: z.string() })).max(2000),
  incident_updates: z.array(z.object({ body: z.string().max(50_000) })).max(500),
});
export class StatuspageFeed implements OutageFeed {
  constructor(private fetcher: typeof fetch = fetch) {}
  async read(source: OutageSource, now: number, signal?: AbortSignal): Promise<OutageReport[]> {
    const base = new URL(source.baseUrl);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) throw new Error("Invalid source");
    const response = await this.fetcher(new URL("/api/v2/incidents.json", base), {
      cache: "no-store", redirect: "error", signal: AbortSignal.any([AbortSignal.timeout(8000), ...(signal ? [signal] : [])]),
      headers: { Accept: "application/json", "User-Agent": "RamuKaakaDemo/0.1 (local prototype outage monitor)" },
    });
    if (!response.ok) throw new Error("Outage source unavailable");
    if (Number(response.headers.get("content-length") ?? 0) > 2_000_000) throw new Error("Outage response too large");
    // Bound bytes even when Content-Length is absent or dishonest.
    const reader = response.body?.getReader(); if (!reader) throw new Error("Empty outage response");
    const decoder = new TextDecoder(); let body = ""; let size = 0;
    try {
      while (true) {
        const chunk = await reader.read(); if (chunk.done) break;
        size += chunk.value.byteLength; if (size > 2_000_000) throw new Error("Outage response too large");
        body += decoder.decode(chunk.value, { stream: true });
      }
      body += decoder.decode();
    } finally { await reader.cancel().catch(() => {}); }
    const data = z.object({ incidents: z.array(incidentSchema).max(100) }).parse(JSON.parse(body));
    if (new Set(data.incidents.map((item) => item.id)).size !== data.incidents.length) throw new Error("Duplicate incident IDs");
    return data.incidents.filter((item) => item.components.some((component) => source.componentIds.includes(component.id))).map((item) => {
      const recovered = ["resolved", "postmortem"].includes(item.status);
      const updatedAt = Date.parse(item.updated_at); const startedAt = Date.parse(item.started_at ?? item.created_at);
      const recoveredAt = item.resolved_at ? Date.parse(item.resolved_at) : null;
      if (updatedAt > now + 60_000 || startedAt > updatedAt || (recovered && (recoveredAt === null || recoveredAt > updatedAt || recoveredAt < startedAt))) throw new Error("Invalid incident timestamps");
      return { key: `${source.id}:${item.id}`, sourceId: source.id, externalId: item.id, providerId: source.providerId, areaId: source.areaId,
        title: item.name.slice(0, 300), detail: (item.incident_updates[0]?.body ?? "").slice(0, 3000),
        status: recovered ? "recovered" : "active", startedAt, updatedAt, recoveredAt, observedAt: now,
        allowAutoClose: source.allowAutoClose, url: new URL(`/incidents/${encodeURIComponent(item.id)}`, base).href,
      };
    });
  }
}
