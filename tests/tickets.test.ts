// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SupportService } from "../src/lib/support/service";
import { FileSupportStore, MemorySupportStore } from "../src/lib/support/store";
import type { Intent, ProviderInput } from "../src/lib/support/types";
import { approval, proposalFor } from "./helpers/natural";
const directories: string[] = [];
afterEach(() => { for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function harness() {
  const dir = mkdtempSync(join(tmpdir(), "support-m3-")); directories.push(dir);
  const path = join(dir, "support.json");
  let intent: Intent = "wifi";
  const provider = { decide: vi.fn(async (input: ProviderInput) => proposalFor(input, intent)), review: vi.fn(async () => approval) };
  const service = new SupportService(provider, Date.now, new FileSupportStore(path));
  const { id } = service.open();
  const send = (next: Intent, message = next as string) => {
    intent = next;
    return service.send(id, { requestId: randomUUID(), revision: service.read(id).revision, message });
  };
  return { dir, path, provider, service, id, send };
}
describe("durable handover", () => {
  it("persists complete handover, acknowledges after save, survives restart and deduplicates retries", async () => {
    const { service, id, send, path, provider } = harness();
    await send("wifi", "The Wi-Fi does not work"); await send("no"); await send("yes"); await send("done");
    const input = { requestId: randomUUID(), revision: 4, message: "Get help", quickReplyId: "human" };
    const [view, duplicate] = await Promise.all([service.send(id, input), service.send(id, input)]);
    expect(view).toEqual(duplicate);
    expect(view.reply.message).toContain("saved in the demo support inbox");
    const ticket = service.operatorTickets()[0];
    expect(ticket).toMatchObject({ status: "open", owner: null, summary: "Unresolved Wi-Fi issue", guestNeed: "The Wi-Fi does not work", attemptedStepIds: ["network", "power", "wifi_toggle", "check"] });
    expect(ticket.outcomes).toContainEqual({ stepId: "wifi_toggle", outcome: "done" });
    expect(ticket.messages).toEqual(view.messages);
    expect(JSON.parse(readFileSync(path, "utf8")).tickets[ticket.id].status).toBe("open");
    const restarted = new SupportService(provider, Date.now, new FileSupportStore(path));
    provider.decide.mockClear();
    expect(restarted.open(id).view).toEqual(view);
    expect(await restarted.send(id, input)).toEqual(view);
    expect(provider.decide).not.toHaveBeenCalled();
    expect(restarted.operatorTickets()).toHaveLength(1);
    await expect(restarted.send(id, { ...input, message: "Changed" })).rejects.toMatchObject({ code: "invalid" });
  });
  it("allows guest resolution before intervention, reopens the same case and preserves attempts", async () => {
    const { service, send } = harness();
    await send("wifi"); const opened = await send("human");
    const fixed = await send("fixed", "It is working now");
    expect(fixed.ticket?.status).toBe("resolved");
    const returned = await send("still_broken", "It stopped working again");
    expect(returned.ticket).toMatchObject({ id: opened.ticket!.id, status: "open" });
    expect(service.operatorTickets()).toHaveLength(1);
    expect(service.operatorTickets()[0].attemptedStepIds).toEqual(["network"]);
    expect(service.operatorTickets()[0].events.map((event) => event.status)).toEqual(["open", "resolved", "open"]);
  });
  it("does not resolve on a claimed repair or operator update; validates transitions and ownership", async () => {
    const { service, send } = harness(); await send("human");
    let ticket = service.operatorTickets()[0];
    expect(() => service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo operator", status: "awaiting_guest" })).toThrow();
    expect(() => service.updateTicket({ id: ticket.id, version: ticket.version, owner: "", status: "in_progress" })).toThrow();
    expect(() => service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo operator", status: "resolved" })).toThrow();
    ticket = { ...ticket, ...service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo operator", status: "in_progress" }) };
    expect(() => service.updateTicket({ id: ticket.id, version: ticket.version - 1, owner: "Other", status: "in_progress" })).toThrow("stale");
    service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo operator", status: "awaiting_guest" });
    const response = await send("acknowledge", "Thanks for checking");
    expect(response.ticket).toMatchObject({ status: "awaiting_guest", owner: "Demo operator" });
    expect(response.reply.quickReplies.some((button) => button.id === "fixed")).toBe(true);
    await send("fixed", "Yes it works now");
    ticket = service.operatorTickets()[0];
    expect(() => service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo operator", status: "in_progress" })).toThrow();
  });
  it("keeps concurrent operator changes made during model generation", async () => {
    const { service, send, id, provider } = harness(); await send("human");
    let finish!: (value: unknown) => void;
    provider.decide.mockImplementationOnce((input) => new Promise((resolve) => { finish = () => resolve(proposalFor(input, "acknowledge")); }));
    const pending = service.send(id, { requestId: randomUUID(), revision: 1, message: "Thanks" });
    const ticket = service.operatorTickets()[0];
    service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo operator", status: "in_progress" });
    finish(null); expect((await pending).ticket).toMatchObject({ status: "in_progress", owner: "Demo operator" });
  });
  it("does not acknowledge failed saves, advances nothing, and allows the same request to retry", async () => {
    const store = new MemorySupportStore();
    const provider = { decide: async (input: ProviderInput) => proposalFor(input), review: async () => approval };
    const service = new SupportService(provider, Date.now, store); const { id } = service.open();
    const input = { requestId: randomUUID(), revision: 0, message: "Get help", quickReplyId: "human" };
    const save = vi.spyOn(store, "save").mockImplementationOnce(() => { throw new Error("disk full"); });
    await expect(service.send(id, input)).rejects.toMatchObject({ code: "unavailable" });
    expect(service.read(id).revision).toBe(0); expect(service.operatorTickets()).toEqual([]);
    expect((await service.send(id, input)).ticket?.status).toBe("open");
    save.mockImplementationOnce(() => { throw new Error("disk full"); });
    const ticket = service.operatorTickets()[0];
    expect(() => service.updateTicket({ id: ticket.id, version: ticket.version, owner: "Demo", status: "in_progress" })).toThrow();
    expect(service.operatorTickets()[0].status).toBe("open");
    save.mockImplementationOnce(() => { throw new Error("disk full"); });
    await expect(service.send(id, { requestId: randomUUID(), revision: 1, message: "It’s fixed now", quickReplyId: "fixed" })).rejects.toMatchObject({ code: "unavailable" });
    expect(service.operatorTickets()[0].status).toBe("open");
    expect(service.read(id).revision).toBe(1);
  });
  it("returns emergency guidance even when the handover cannot be persisted", async () => {
    const store = new MemorySupportStore(); const service = new SupportService({ decide: vi.fn(), review: vi.fn() }, Date.now, store);
    const { id } = service.open(); vi.spyOn(store, "save").mockImplementation(() => { throw new Error("disk full"); });
    await expect(service.send(id, { requestId: randomUUID(), revision: 0, message: "There are sparks" })).rejects.toMatchObject({ code: "unavailable", safetyReply: expect.stringContaining("112") });
    expect(service.operatorTickets()).toHaveLength(0);
  });
  it("isolates sessions and rejects client-supplied stay/ticket ownership", async () => {
    const { service, id, send } = harness(); await send("human");
    const other = service.open(); expect(other.view.ticket).toBeUndefined();
    await expect(service.send(other.id, { requestId: randomUUID(), revision: 0, message: "fixed", ticketId: service.read(id).ticket!.id })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.send(other.id, { requestId: randomUUID(), revision: 0, message: "Get help", stayId: "other-stay" })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.send("unknown", { requestId: randomUUID(), revision: 0, message: "fixed" })).rejects.toMatchObject({ code: "expired" });
    expect(service.operatorTickets()[0].status).toBe("open");
  });
  it("fails closed on damaged storage instead of erasing existing tickets", () => {
    const { path, provider } = harness(); writeFileSync(path, "broken JSON");
    expect(() => new SupportService(provider, Date.now, new FileSupportStore(path))).toThrow();
    expect(readFileSync(path, "utf8")).toBe("broken JSON");
  });
});

it("retains ticket history beyond the ordinary idle-session timeout", async () => {
  let now = 0;
  const store = new MemorySupportStore();
  const provider = { decide: async (input: ProviderInput) => proposalFor(input), review: async () => approval };
  const service = new SupportService(provider, () => now, store);
  const { id } = service.open();
  await service.send(id, { requestId: randomUUID(), revision: 0, message: "Get help", quickReplyId: "human" });
  now = 2 * 3_600_000;
  const restarted = new SupportService(provider, () => now, store);
  expect(restarted.open(id).view.ticket?.status).toBe("open");
  expect(restarted.read(id).messages).toHaveLength(3);
});

it("summarizes the reported problem rather than an earlier greeting", async () => {
  const { service, send } = harness();
  await send("greeting", "Hello");
  await send("wifi", "My laptop cannot connect to the apartment Wi-Fi");
  await send("human", "I want a human");
  expect(service.operatorTickets()[0].guestNeed).toBe("My laptop cannot connect to the apartment Wi-Fi");
});
