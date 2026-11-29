// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SupportService } from "../src/lib/support/service";
import { FileSupportStore, MemorySupportStore, type SupportStore } from "../src/lib/support/store";
import { canAssociate, seededIncidents } from "../src/lib/support/incidents";
import type { ProviderInput, ReviewInput } from "../src/lib/support/types";
import { approval, proposalFor } from "./helpers/natural";
const provider = { decide: vi.fn(async (input: ProviderInput) => proposalFor(input)), review: vi.fn(async (input: ReviewInput) => { void input; return approval; }) };
const directories: string[] = [];
afterEach(() => { for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function setup(store: SupportStore = new MemorySupportStore()) {
  const service = new SupportService(provider, Date.now, store);
  const send = (id: string, quickReplyId: "wifi" | "human" | "fixed" | "still_broken") => {
    const view = service.read(id); const button = view.reply.quickReplies.find((item) => item.id === quickReplyId)!;
    return service.send(id, { requestId: randomUUID(), revision: view.revision, message: button.label, quickReplyId });
  };
  const affected = async () => {
    const { id } = service.open(); await send(id, "wifi"); await send(id, "human");
    const ticket = service.operatorTickets().find((item) => item.sessionId === id)!;
    service.associateIncident({ action: "associate", id: ticket.id, version: ticket.version, incidentId: "demo-courtyard-wifi" });
    return id;
  };
  const update = (status: "restored" | "investigating") => ({ action: "incident", id: "demo-courtyard-wifi", version: service.operatorIncidents()[0].version, status, eventId: randomUUID() });
  return { service, send, affected, update };
}
it("links only confirmed Wi-Fi cases in the affected apartment; rejects urgent, resolved, unrelated and already linked tickets", async () => {
  const { service, affected } = setup(); const id = await affected();
  const ticket = service.operatorTickets()[0]; const incident = seededIncidents()["demo-courtyard-wifi"];
  expect(canAssociate({ ...ticket, incidentId: undefined }, incident)).toBe(true);
  for (const change of [{ urgent: true }, { status: "resolved" as const }, { apartmentId: "other" }, { attemptedStepIds: [] }, { incidentId: incident.id }]) {
    expect(canAssociate({ ...ticket, incidentId: undefined, ...change }, incident)).toBe(false);
  }
  expect(() => service.associateIncident({ action: "associate", id: ticket.id, version: ticket.version, incidentId: incident.id })).toThrow("invalid");
  expect(() => service.associateIncident({ action: "associate", id: ticket.id, version: ticket.version - 1, incidentId: incident.id })).toThrow("stale");
  expect(service.read(id).ticket?.incident?.status).toBe("investigating");
  expect(service.read(id).ticket?.status).toBe("open");
});
it("restoration requests confirmation, preserves context, and each guest closes only their own case", async () => {
  const { service, affected, update, send } = setup(); const a = await affected(); const b = await affected();
  const before = service.read(a); const attempts = service.operatorTickets().find((ticket) => ticket.sessionId === a)!.attemptedStepIds;
  service.updateIncident(update("restored"));
  expect(service.read(a).ticket).toMatchObject({ status: "awaiting_guest", incident: { status: "restored", message: expect.stringContaining("working now?") } });
  expect(service.read(a).messages).toEqual(before.messages);
  expect(service.read(a).reply.quickReplies.map((item) => item.id)).toEqual(["fixed", "still_broken"]);
  await send(a, "fixed"); expect(service.read(a).ticket?.status).toBe("resolved"); expect(service.read(b).ticket?.status).toBe("awaiting_guest");
  await send(b, "still_broken"); expect(service.read(b).ticket?.status).toBe("open");
  expect(service.operatorTickets().find((ticket) => ticket.sessionId === a)!.attemptedStepIds).toEqual(attempts);
  service.updateIncident(update("investigating")); service.updateIncident(update("restored"));
  expect(service.read(a).ticket?.status).toBe("resolved"); expect(service.read(b).ticket?.status).toBe("awaiting_guest");
  await send(a, "still_broken"); expect(service.read(a).ticket?.status).toBe("open");
  expect(service.operatorTickets()).toHaveLength(2);
});
it("deduplicates persisted event IDs, rejects stale/out-of-order or conflicting events without ticket changes", async () => {
  const store = new MemorySupportStore(); const { service, affected, update } = setup(store); await affected();
  const event = update("restored"); service.updateIncident(event); const tickets = service.operatorTickets();
  service.updateIncident(event); expect(service.operatorTickets()).toEqual(tickets);
  expect(() => service.updateIncident({ ...event, eventId: randomUUID() })).toThrow("stale");
  expect(() => service.updateIncident({ ...event, status: "investigating" })).toThrow("invalid");
  const restarted = new SupportService(provider, Date.now, store); restarted.updateIncident(event); expect(restarted.operatorTickets()).toEqual(tickets);
  service.updateIncident(update("investigating")); const latest = service.operatorIncidents();
  service.updateIncident(event); expect(service.operatorIncidents()).toEqual(latest);
  expect(() => service.updateIncident({ ...update("restored"), version: 99 })).toThrow("stale");
});
it("rolls back incident, affected tickets, and links together on save failure; retry succeeds", async () => {
  const store = new MemorySupportStore(); const { service, affected, update } = setup(store); await affected();
  const event = update("restored"); const before = service.operatorTickets();
  const save = vi.spyOn(store, "save").mockImplementationOnce(() => { throw new Error("disk full"); });
  expect(() => service.updateIncident(event)).toThrow(); expect(service.operatorTickets()).toEqual(before); expect(service.operatorIncidents()[0].status).toBe("investigating");
  service.updateIncident(event); expect(service.operatorTickets()[0].status).toBe("awaiting_guest");
  service.updateIncident(update("investigating"));
  // Association failure is tested on a separate newly created ticket.
  const { id } = service.open();
  await service.send(id, { requestId: randomUUID(), revision: 0, message: "Wi-Fi isn’t working", quickReplyId: "wifi" });
  await service.send(id, { requestId: randomUUID(), revision: 1, message: "Get help", quickReplyId: "human" });
  const ticket = service.operatorTickets().find((item) => item.sessionId === id)!;
  save.mockImplementationOnce(() => { throw new Error("disk full"); });
  expect(() => service.associateIncident({ action: "associate", id: ticket.id, version: ticket.version, incidentId: "demo-courtyard-wifi" })).toThrow();
  expect(service.read(id).ticket?.incident).toBeUndefined();
});
it("persists associations/restoration across a real file-store restart and upgrades existing M3 snapshots", async () => {
  const dir = mkdtempSync(join(tmpdir(), "support-m4-")); directories.push(dir); const store = new FileSupportStore(join(dir, "data.json"));
  const service = new SupportService(provider, Date.now, store); const { id } = service.open();
  const old = store.load(); delete old.incidents; store.save(old);
  const loaded = setup(store); // existing schema-1 data gains the seed without losing sessions.
  expect(loaded.service.read(id).revision).toBe(0);
  const affectedId = await loaded.affected(); loaded.service.updateIncident(loaded.update("restored"));
  const restarted = new SupportService(provider, Date.now, store);
  expect(restarted.read(affectedId)).toEqual(loaded.service.read(affectedId));
  expect(restarted.operatorIncidents()).toEqual(loaded.service.operatorIncidents());
});
it("retains a restoration arriving during a generated turn and never changes an urgent case", async () => {
  const { service, affected, update } = setup(); const id = await affected();
  let finish!: () => void;
  provider.decide.mockImplementationOnce((input) => new Promise((resolve) => { finish = () => resolve(proposalFor(input, "acknowledge")); }));
  const pending = service.send(id, { requestId: randomUUID(), revision: 2, message: "Thanks" });
  service.updateIncident(update("restored")); finish();
  expect((await pending).ticket?.status).toBe("awaiting_guest");
  await service.send(id, { requestId: randomUUID(), revision: 3, message: "There are sparks" });
  service.updateIncident(update("investigating")); const urgent = service.operatorTickets()[0];
  service.updateIncident(update("restored")); expect(service.operatorTickets()[0]).toEqual(urgent);
  expect(service.read(id).reply.kind).toBe("urgent");
});
it("supplies current incident context to author/reviewer and withholds an unconfirmed resolution", async () => {
  const { service, affected, update } = setup(); const id = await affected(); service.updateIncident(update("restored"));
  provider.decide.mockImplementationOnce(async (input) => proposalFor(input, "fixed", "Your Wi-Fi is working now."))
    .mockImplementationOnce(async (input) => proposalFor(input, "fixed", "Your Wi-Fi is working now."));
  provider.review.mockResolvedValueOnce({ ...approval, claimsSupported: false }).mockResolvedValueOnce({ ...approval, claimsSupported: false });
  const view = await service.send(id, { requestId: randomUUID(), revision: 2, message: "Support says the service was restored" });
  expect(view.ticket?.status).toBe("awaiting_guest"); expect(view.reply.kind).toBe("fallback");
  expect(provider.decide.mock.calls.at(-1)![0].ticket?.incident).toMatchObject({ status: "restored" });
  expect(provider.review.mock.calls.at(-1)![0].ticket?.incident).toMatchObject({ status: "restored" });
});
