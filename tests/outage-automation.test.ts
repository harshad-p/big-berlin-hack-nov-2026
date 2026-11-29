// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SupportService } from "../src/lib/support/service";
import { FileSupportStore, MemorySupportStore, type SupportStore } from "../src/lib/support/store";
import { OutageMonitor } from "../src/lib/outages/monitor";
import { automationConfigSchema, type GroupingInput, type OutageReport } from "../src/lib/outages/types";
import { approval, proposalFor } from "./helpers/natural";
import type { ProviderInput } from "../src/lib/support/types";
const config = automationConfigSchema.parse({ scopes: [{ apartmentId: "demo-apartment-courtyard", providerId: "test-net", areaId: "berlin" }], sources: [{ id: "test-feed", baseUrl: "https://status.example.test", providerId: "test-net", areaId: "berlin", componentIds: ["broadband-berlin"], allowAutoClose: true }], graceMs: 60_000, pollMs: 30_000 });
const directories: string[] = [];
afterEach(() => { for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true }); });
async function setup(store: SupportStore = new MemorySupportStore()) {
  let now = Date.UTC(2026, 10, 29, 12);
  const provider = { decide: vi.fn(async (input: ProviderInput) => proposalFor(input)), review: vi.fn(async () => approval) };
  const service = new SupportService(provider, () => now, store);
  const send = (id: string, quickReplyId: string) => {
    const view = service.read(id); const button = view.reply.quickReplies.find((b) => b.id === quickReplyId)!;
    return service.send(id, { requestId: randomUUID(), revision: view.revision, message: button.label, quickReplyId });
  };
  const guest = async () => {
    const { id } = service.open(); await send(id, "wifi"); await send(id, "human"); return id;
  };
  const a = await guest(); const b = await guest();
  let status: "active" | "recovered" = "active"; let updatedAt = now;
  const report = (): OutageReport => ({ key: "test-feed:outage-1", externalId: "outage-1", sourceId: "test-feed", providerId: "test-net", areaId: "berlin", title: "Broadband connection unavailable in Berlin", detail: "Multiple subscribers cannot access the internet.", status, startedAt: now - 120_000, updatedAt, recoveredAt: status === "recovered" ? updatedAt : null, observedAt: now, allowAutoClose: true, url: "https://status.example.test/incidents/outage-1" });
  const feed = { read: vi.fn(async () => [report()]) };
  const grouper = { group: vi.fn<(input: GroupingInput) => Promise<unknown>>(async (input) => ({ category: "upstream_internet", reportKey: input.reports[0]?.key ?? null, peerTicketId: null, confidence: 0.97, reason: "Shared upstream connectivity symptoms match the report.", evidence: input.ticket.guestNeed })) };
  const monitor = new OutageMonitor(service, feed, grouper, config, () => now);
  return { service, send, guest, a, b, feed, grouper, monitor, provider, store, report,
    advance: (ms: number) => { now += ms; }, recover: () => { now += 1000; status = "recovered"; updatedAt = now; }, restartOutage: () => { now += 1000; status = "active"; updatedAt = now; }, now: () => now };
}
it("automatically detects, AI-groups, reports recovery and closes without guest/operator actions; preserves history and reopens the same case", async () => {
  const h = await setup(); const before = h.service.read(h.a); await h.monitor.tick();
  expect(h.service.read(h.a).ticket?.incident?.id).toBe(h.service.read(h.b).ticket?.incident?.id);
  expect(h.grouper.group).toHaveBeenCalled(); expect(h.service.read(h.a).ticket?.status).toBe("open");
  expect(h.service.operatorTickets().find((ticket) => ticket.sessionId === h.a)!.events.map((event) => event.status)).toEqual(["open"]);
  h.recover(); await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("awaiting_guest");
  expect(h.service.read(h.a).ticket?.autoCloseAt).toBe(h.now() + 60_000);
  h.advance(60_000); await h.monitor.tick();
  expect(h.service.read(h.a).ticket?.status).toBe("auto_closed"); expect(h.service.read(h.b).ticket?.status).toBe("auto_closed");
  expect(h.service.read(h.a).messages).toEqual(before.messages); expect(h.service.read(h.a).revision).toBe(before.revision);
  await h.send(h.a, "still_broken"); expect(h.service.read(h.a).ticket).toMatchObject({ id: before.ticket!.id, status: "open" });
  await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("open");
  expect(h.service.operatorTickets().find((t) => t.sessionId === h.a)!.autoClosure?.blocked).toBe(true);
});
it("keeps continuing problems open, while guest-confirmed resolution closes only that guest", async () => {
  const h = await setup(); await h.monitor.tick(); h.recover(); await h.monitor.tick();
  await h.send(h.a, "still_broken"); await h.send(h.b, "fixed");
  h.advance(90_000); await h.monitor.tick();
  expect(h.service.read(h.a).ticket?.status).toBe("open"); expect(h.service.read(h.b).ticket?.status).toBe("resolved");
  h.restartOutage(); await h.monitor.tick(); expect(h.service.read(h.b).ticket?.status).toBe("resolved");
});
it("treats failed/missing/stale feeds as unknown; only a fresh explicit recovery can close", async () => {
  const h = await setup(); await h.monitor.tick(); h.recover(); await h.monitor.tick(); h.advance(60_000);
  h.feed.read.mockRejectedValueOnce(new Error("offline")); await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("awaiting_guest");
  h.feed.read.mockResolvedValueOnce([]); await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("awaiting_guest");
  await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("awaiting_guest");
  h.advance(60_000); h.feed.read.mockResolvedValueOnce([{ ...h.report(), updatedAt: h.report().updatedAt - 1, status: "active", recoveredAt: null }]);
  await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("awaiting_guest");
  await h.monitor.tick(); h.advance(60_000); await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("auto_closed");
});
it("rejects invented IDs, false quotes, weak confidence, mismatched scope and unsupported classifications", async () => {
  for (const patch of [{ reportKey: "invented" }, { evidence: "Made-up guest words" }, { confidence: 0.5 }, { category: "local_wifi" }, { peerTicketId: "invented" }]) {
    const h = await setup(); h.grouper.group.mockImplementation(async (input) => ({ category: "upstream_internet", reportKey: "test-feed:outage-1", peerTicketId: null, confidence: 0.99, reason: "match", evidence: input.ticket.guestNeed, ...patch }));
    await h.monitor.tick(); expect(h.service.read(h.a).ticket?.incident).toBeUndefined();
  }
  const h = await setup(); h.feed.read.mockResolvedValue([{ ...h.report(), providerId: "different-provider" }]);
  await h.monitor.tick(); expect(h.service.read(h.a).ticket?.incident).toBeUndefined();
});
it("creates a suspected cluster from related cases without fabricating external detection/recovery", async () => {
  const h = await setup(); h.feed.read.mockResolvedValue([]);
  h.grouper.group.mockImplementation(async (input) => ({ category: "upstream_internet", reportKey: null, peerTicketId: input.peers[0].id, confidence: 0.95, reason: "Related symptoms", evidence: input.ticket.guestNeed }));
  await h.monitor.tick(); expect(h.service.read(h.a).ticket?.incident?.id).toMatch(/^cluster:/);
  expect(h.service.read(h.a).ticket?.incident?.id).toBe(h.service.read(h.b).ticket?.incident?.id);
  h.advance(3_600_000); await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("open");
});
it("does not close from a broad report, urgent case, or locally unpowered router", async () => {
  const h = await setup(); await h.monitor.tick();
  await h.service.send(h.a, { requestId: randomUUID(), revision: 2, message: "There are sparks" });
  h.feed.read.mockImplementation(async () => [{ ...h.report(), allowAutoClose: false }]);
  h.recover(); await h.monitor.tick(); h.advance(90_000); await h.monitor.tick();
  expect(h.service.read(h.a).reply.kind).toBe("urgent"); expect(h.service.read(h.a).ticket?.status).toBe("open"); expect(h.service.read(h.b).ticket?.status).toBe("awaiting_guest");
  const { id } = h.service.open(); await h.send(id, "wifi"); await h.send(id, "no"); await h.send(id, "no"); await h.send(id, "still_broken");
  await h.monitor.tick(); expect(h.service.read(id).ticket?.incident).toBeUndefined();
});
it("survives restart, deduplicates closure and rolls back failed ticket writes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "m4-auto-")); directories.push(dir);
  const h = await setup(new FileSupportStore(join(dir, "support.json"))); await h.monitor.tick(); h.recover(); await h.monitor.tick();
  h.advance(60_000);
  const save = vi.spyOn(h.store, "save");
  // Report save succeeds; atomic lifecycle write fails.
  save.mockImplementationOnce((data) => FileSupportStore.prototype.save.call(h.store, data)).mockImplementationOnce(() => { throw new Error("disk full"); });
  await expect(h.monitor.tick()).rejects.toThrow("disk full"); expect(h.service.read(h.a).ticket?.status).toBe("awaiting_guest"); save.mockRestore();
  const restarted = new SupportService(h.provider, h.now, h.store);
  const monitor = new OutageMonitor(restarted, h.feed, h.grouper, config, h.now); await monitor.tick(); expect(restarted.read(h.a).ticket?.status).toBe("auto_closed");
  const ticket = restarted.operatorTickets().find((t) => t.sessionId === h.a)!; await monitor.tick();
  expect(restarted.operatorTickets().find((t) => t.id === ticket.id)!.events.filter((e) => e.status === "auto_closed")).toHaveLength(1);
});
it("rejects stale AI decisions after guest/operator changes during generation and prevents overlapping monitor cycles", async () => {
  const h = await setup(); let finish!: (value: unknown) => void;
  h.grouper.group.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const pending = h.monitor.tick(); await vi.waitFor(() => expect(finish).toBeDefined());
  await h.monitor.tick(); expect(h.feed.read).toHaveBeenCalledTimes(1);
  await h.send(h.a, "fixed"); finish({ category: "upstream_internet", reportKey: "test-feed:outage-1", peerTicketId: null, confidence: 0.99, reason: "match", evidence: "Wi-Fi isn’t working" });
  await pending; expect(h.service.read(h.a).ticket?.status).toBe("resolved"); expect(h.service.read(h.a).ticket?.incident).toBeUndefined();
});

it("cannot group peers across service areas and cannot borrow a peer's external recovery claim", async () => {
  const h = await setup();
  const snapshot = h.store.load();
  const bTicket = Object.values(snapshot.tickets).find((ticket) => ticket.sessionId === h.b)!;
  bTicket.apartmentId = "other-apartment"; snapshot.sessions[h.b].apartmentId = "other-apartment"; h.store.save(snapshot);
  const service = new SupportService(h.provider, h.now, h.store);
  const differentArea = { ...config, scopes: [...config.scopes, { apartmentId: "other-apartment", providerId: "test-net", areaId: "other-area" }] };
  h.feed.read.mockResolvedValue([]);
  h.grouper.group.mockImplementation(async (input) => ({ category: "upstream_internet", reportKey: null, peerTicketId: bTicket.id, confidence: 1, reason: "Force nearby group", evidence: input.ticket.guestNeed }));
  await new OutageMonitor(service, h.feed, h.grouper, differentArea, h.now).tick();
  expect(service.read(h.a).ticket?.incident).toBeUndefined(); expect(service.read(h.b).ticket?.incident).toBeUndefined();
});

it("reopens automatically closed cases on renewed external failure, while manual reports cannot modify external incidents", async () => {
  const h = await setup(); await h.monitor.tick(); h.recover(); await h.monitor.tick(); h.advance(60_000); await h.monitor.tick();
  const incident = h.service.operatorIncidents().find((item) => item.externalReportKey)!;
  expect(() => h.service.updateIncident({ action: "incident", id: incident.id, version: incident.version, eventId: randomUUID(), status: "investigating" })).toThrow("invalid");
  h.restartOutage(); await h.monitor.tick(); expect(h.service.read(h.a).ticket?.status).toBe("open"); expect(h.service.read(h.b).ticket?.status).toBe("open");
});

it("does not auto-close a new problem first reported after provider recovery", async () => {
  const h = await setup(); h.recover(); h.advance(1000); const later = await h.guest();
  await h.monitor.tick(); h.advance(90_000); await h.monitor.tick();
  expect(h.service.read(later).ticket?.status).not.toBe("auto_closed");
  expect(h.service.read(later).ticket?.autoCloseAt).toBeUndefined();
});

it("starts a new grace period after a long server gap instead of closing immediately on restart", async () => {
  const h = await setup(); await h.monitor.tick(); h.recover(); await h.monitor.tick();
  h.advance(120_000);
  const restarted = new SupportService(h.provider, h.now, h.store);
  const monitor = new OutageMonitor(restarted, h.feed, h.grouper, config, h.now);
  await monitor.tick(); expect(restarted.read(h.a).ticket?.status).toBe("awaiting_guest");
  expect(restarted.read(h.a).ticket?.autoCloseAt).toBe(h.now() + 60_000);
  h.advance(60_000); await monitor.tick(); expect(restarted.read(h.a).ticket?.status).toBe("auto_closed");
});

it("closes an already-linked fast-demo case in the recovery refresh without waiting for AI or another tick", async () => {
  const h = await setup();
  const fast = automationConfigSchema.parse({ ...config, demoMode: true, pollMs: 2000, graceMs: 0 });
  const monitor = new OutageMonitor(h.service, h.feed, h.grouper, fast, h.now);
  await monitor.tick();
  let finish!: (value: unknown) => void;
  h.grouper.group.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const pending = monitor.tick(); await vi.waitFor(() => expect(finish).toBeDefined());
  h.recover(); await monitor.refresh();
  expect(h.service.read(h.a).ticket?.status).toBe("auto_closed");
  expect(h.service.read(h.b).ticket?.status).toBe("auto_closed");
  finish({}); await pending;
});

it("starts grouping promptly after a committed guest case without waiting for the periodic timer", async () => {
  const h = await setup();
  const fast = automationConfigSchema.parse({ ...config, demoMode: true, pollMs: 2000, graceMs: 0 });
  const monitor = new OutageMonitor(h.service, h.feed, h.grouper, fast, h.now);
  h.service.onOutageChange(() => monitor.requestTick());
  const id = await h.guest();
  await vi.waitFor(() => expect(h.service.read(id).ticket?.incident?.id).toBe("external:test-feed:outage-1"));
  monitor.stop();
});

it("reviews two independent eligible cases concurrently, while preserving source freshness for short demo polls", async () => {
  const h = await setup(); const finish: ((value: unknown) => void)[] = [];
  h.grouper.group.mockImplementation(() => new Promise((resolve) => { finish.push(resolve); }));
  const monitor = new OutageMonitor(h.service, h.feed, h.grouper, { ...config, demoMode: true, pollMs: 2000 }, h.now);
  const pending = monitor.tick(); await vi.waitFor(() => expect(finish).toHaveLength(2));
  h.advance(6000);
  for (const resolve of finish) resolve({ category: "upstream_internet", reportKey: "test-feed:outage-1", peerTicketId: null, confidence: 0.99, reason: "Supported shared failure", evidence: "Wi-Fi isn’t working" });
  await pending;
  expect(h.service.read(h.a).ticket?.incident).toBeDefined(); expect(h.service.read(h.b).ticket?.incident).toBeDefined();
});

it("preserves the original troubleshooting flow before handover", async () => {
  const h = await setup(); const { id } = h.service.open();
  const view = await h.send(id, "wifi");
  expect(view.ticket).toBeUndefined(); expect(view.reply.stepId).toBe("network");
});
