// @vitest-environment node
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { replyFor } from "../src/lib/support/procedure";
import { SupportService, type SendInput } from "../src/lib/support/service";
import type { ChatView, Intent, ProviderInput } from "../src/lib/support/types";

function harness() {
  const decide = vi.fn(async (input: ProviderInput) => ({ intent: "wifi", reply: replyFor(input.state, "wifi") }));
  const service = new SupportService({ decide });
  const { id, view } = service.open();
  const payload = (revision = 0, message = "My internet is not working"): SendInput => ({ revision, message, requestId: randomUUID() });
  return { service, decide, id, view, payload };
}

describe("support service", () => {
  it("preserves attempts, outcomes and history across voice/text switches with idempotent voice sends", async () => {
    const { service, id, decide, payload } = harness();
    const spoken = { ...payload(), channel: "voice" as const };
    const first = await service.send(id, spoken);
    expect(await service.send(id, spoken)).toEqual(first);
    const second = await service.send(id, { ...payload(first.revision, "Yes"), quickReplyId: "yes", channel: "text" });
    decide.mockImplementationOnce(async (input) => ({ intent: "still_broken", reply: replyFor(input.state, "still_broken") }));
    const final = await service.send(id, { ...payload(second.revision, "It still does not work"), channel: "voice" });
    expect(decide.mock.calls[1][0].state.attemptedStepIds).toEqual(["network", "connect"]);
    expect(final.reply.stepId).toBe("power");
    expect(final.messages.filter((item) => item.role === "guest").map((item) => item.channel)).toEqual(["voice", "text", "voice"]);
    expect(service.read(id)).toEqual(final);
    final.messages.splice(0);
    expect(service.read(id).messages).toHaveLength(7);
    expect(() => service.read("missing")).toThrow("expired");
  });
  it("uses Gemini reasoning for free text with conversation and apartment state", async () => {
    const { service, id, decide, payload } = harness();
    const view = await service.send(id, payload());
    expect(view.reply.stepId).toBe("network");
    expect(decide).toHaveBeenCalledOnce();
    expect(decide.mock.calls[0][0]).toMatchObject({ message: "My internet is not working", state: { phase: "start", attemptedStepIds: [] } });
    expect(decide.mock.calls[0][0].history).toHaveLength(1);
    expect(service.open(id).view).toEqual(view);
  });
  it("keeps separate sessions and returns copies of state", async () => {
    const { service, id, payload } = harness();
    const second = service.open();
    const view = await service.send(id, payload());
    view.messages.splice(0);
    expect(service.open(id).view.messages).toHaveLength(3);
    expect(service.open(second.id).view.messages).toHaveLength(1);
  });
  it("executes offered quick replies locally and preserves attempts in subsequent model context", async () => {
    const { service, id, decide, payload } = harness();
    let view = await service.send(id, payload());
    view = await service.send(id, { ...payload(view.revision, "Yes"), quickReplyId: "yes" });
    expect(view.reply.stepId).toBe("connect");
    await service.send(id, payload(view.revision, "It still won’t load websites"));
    expect(decide.mock.calls[1][0].state.attemptedStepIds).toEqual(["network", "connect"]);
  });
  it("rejects unoffered quick replies, forged labels and client state", async () => {
    const { service, id, payload } = harness();
    await expect(service.send(id, { ...payload(), quickReplyId: "fixed" })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.send(id, { ...payload(), quickReplyId: "wifi" })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.send(id, { ...payload(), state: { phase: "resolved" } })).rejects.toMatchObject({ code: "invalid" });
  });
  it("deduplicates concurrent and completed sends; rejects reused IDs with different content", async () => {
    const { service, id, decide, payload } = harness();
    const input = payload();
    const [a, b] = await Promise.all([service.send(id, input), service.send(id, input)]);
    expect(a).toEqual(b);
    expect(await service.send(id, input)).toEqual(a);
    expect(decide).toHaveBeenCalledOnce();
    await expect(service.send(id, { ...input, message: "different" })).rejects.toMatchObject({ code: "invalid" });
    expect(service.open(id).view.messages).toHaveLength(3);
  });
  it("rejects overlapping different sends and stale revisions", async () => {
    const { service, id, payload } = harness();
    const pending = service.send(id, payload());
    await expect(service.send(id, payload())).rejects.toMatchObject({ code: "busy" });
    await pending;
    await expect(service.send(id, payload())).rejects.toMatchObject({ code: "stale" });
  });
  it("routes danger and human requests without a provider or false delivery claim", async () => {
    for (const [message, kind] of [["There are sparks at the router", "urgent"], ["I want a human", "handover"]]) {
      const { service, id, decide, payload } = harness();
      const view = await service.send(id, payload(0, message));
      expect(view.reply.kind).toBe(kind);
      expect(view.reply.message).toMatch(/No (one|request)/u);
      expect(decide).not.toHaveBeenCalled();
    }
  });
  it.each(["error", "unsafe"])("returns an honest fallback on provider %s and retains the active step for retry", async (mode) => {
    const { service, id, decide, payload } = harness();
    const started = await service.send(id, payload());
    if (mode === "error") decide.mockRejectedValueOnce(new Error("SECRET provider error"));
    else decide.mockResolvedValueOnce({ intent: "wifi", reply: { ...started.reply, message: "Support was dispatched" } });
    const view = await service.send(id, payload(1, "Yes, I see the network"));
    expect(view.reply.kind).toBe("fallback");
    expect(JSON.stringify(view)).not.toMatch(/SECRET|dispatched/u);
    decide.mockImplementationOnce(async (input) => ({ intent: "yes", reply: replyFor(input.state, "yes") }));
    const retried = await service.send(id, { ...payload(2, "Try again"), quickReplyId: "retry" });
    expect(decide.mock.calls[2][0]).toMatchObject({ message: "Yes, I see the network", state: { phase: "network", attemptedStepIds: ["network"] } });
    expect(retried.reply.stepId).toBe("connect");
  });
  it("does not resolve unsupported or ambiguous input", async () => {
    const { service, id, decide, payload } = harness();
    decide.mockImplementationOnce(async (input) => ({ intent: "unknown", reply: replyFor(input.state, "unknown") }));
    const view = await service.send(id, payload(0, "What is the checkout time?"));
    expect(view.reply.message).toContain("only have Wi-Fi guidance");
    expect(view.reply.kind).not.toBe("resolved");
  });
  it("expires idle sessions without pretending history was preserved", async () => {
    let now = 0;
    const service = new SupportService({ decide: vi.fn() }, () => now);
    const first = service.open();
    now = 3_600_001;
    await expect(service.send(first.id, { requestId: randomUUID(), revision: 0, message: "hello" })).rejects.toMatchObject({ code: "expired" });
    expect(service.open(first.id).id).not.toBe(first.id);
  });
  it("completes both unresolved and resolved quick-reply demo flows", async () => {
    for (const final of ["fixed", "still_broken"] as Intent[]) {
      const { service, id, payload } = harness();
      let view: ChatView = await service.send(id, payload());
      for (const action of ["yes", "still_broken", "yes", "done", final]) {
        const button = view.reply.quickReplies.find((item) => item.id === action)!;
        view = await service.send(id, { ...payload(view.revision, button.label), quickReplyId: action as SendInput["quickReplyId"] });
        if (action === "done") {
          expect(view.reply.kind).toBe("resolution_check");
          expect(view.reply.message).toBe("Is the Wi-Fi working now?");
        }
      }
      expect(view.reply.kind).toBe(final === "fixed" ? "resolved" : "handover");
      const steps = view.messages.flatMap((item) => item.reply?.stepId ? [item.reply.stepId] : []);
      expect(steps).toEqual(["network", "connect", "power", "wifi_toggle", "check"]);
      expect(steps.length).toBe(new Set(steps).size);
    }
  });
});
