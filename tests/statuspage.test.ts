// @vitest-environment node
import { expect, it, vi } from "vitest";
import { StatuspageFeed } from "../src/lib/providers/statuspage";
import { automationConfigSchema, sourceSchema } from "../src/lib/outages/types";
const now = Date.UTC(2026, 10, 29, 12);
const source = sourceSchema.parse({ id: "provider", baseUrl: "https://status.example.test", providerId: "provider", areaId: "berlin", componentIds: ["berlin-broadband"], allowAutoClose: true });
const incident = { id: "event", name: "Broadband outage", status: "investigating", created_at: new Date(now - 120_000).toISOString(), updated_at: new Date(now - 60_000).toISOString(), resolved_at: null, components: [{ id: "berlin-broadband" }], incident_updates: [{ body: "No internet connectivity" }] };
it("reads public JSON, filters configured components and requires explicit resolution", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ incidents: [incident, { ...incident, id: "unrelated", components: [{ id: "cloud-ai" }] }] }))
    .mockResolvedValueOnce(Response.json({ incidents: [{ ...incident, status: "monitoring" }] }))
    .mockResolvedValueOnce(Response.json({ incidents: [{ ...incident, status: "resolved", resolved_at: incident.updated_at }] }));
  const feed = new StatuspageFeed(fetcher);
  expect(await feed.read(source, now)).toMatchObject([{ key: "provider:event", status: "active", providerId: "provider", areaId: "berlin" }]);
  expect((await feed.read(source, now))[0].status).toBe("active");
  expect((await feed.read(source, now))[0]).toMatchObject({ status: "recovered", recoveredAt: now - 60_000 });
  expect(fetcher.mock.calls[0][0].href).toBe("https://status.example.test/api/v2/incidents.json");
  expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: "error", cache: "no-store" });
});
it.each([
  { incidents: [{ ...incident, status: "resolved" }] },
  { incidents: [{ ...incident, status: "scheduled" }] },
  { incidents: [{ ...incident, updated_at: "not a date" }] },
  { incidents: [{ ...incident, updated_at: new Date(now + 600_000).toISOString() }] },
  { incidents: [incident, incident] }, { healthy: true },
])("fails closed on malformed, contradictory or unsupported events", async (value) => {
  const feed = new StatuspageFeed(vi.fn().mockResolvedValue(Response.json(value)));
  await expect(feed.read(source, now)).rejects.toThrow();
});
it("treats empty results as no observations rather than recovery and rejects errors/oversized responses", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ incidents: [] })).mockResolvedValueOnce(new Response("offline", { status: 503 })).mockResolvedValueOnce(new Response("x", { headers: { "content-length": "2000001" } }));
  const feed = new StatuspageFeed(fetcher); expect(await feed.read(source, now)).toEqual([]);
  await expect(feed.read(source, now)).rejects.toThrow(); await expect(feed.read(source, now)).rejects.toThrow();
});
it("rejects insecure feeds, duplicate scopes, and unsafe timing configuration", () => {
  expect(sourceSchema.safeParse({ ...source, baseUrl: "http://localhost/private" }).success).toBe(false);
  expect(automationConfigSchema.safeParse({ scopes: [], sources: [source, source] }).success).toBe(false);
  expect(automationConfigSchema.safeParse({ scopes: [], sources: [], graceMs: 0 }).success).toBe(false);
});

it("allows fast timing only with explicit fictional demo configuration", () => {
  expect(automationConfigSchema.safeParse({ scopes: [], sources: [], graceMs: 0, pollMs: 2000 }).success).toBe(false);
  expect(automationConfigSchema.safeParse({ scopes: [], sources: [], demoMode: true, graceMs: 0, pollMs: 2000 }).success).toBe(true);
});
