// @vitest-environment node
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { SupportService, type SendInput } from "../src/lib/support/service";
import { approval, proposalFor } from "./helpers/natural";
import type { Intent, ProviderInput, ReviewInput } from "../src/lib/support/types";
function harness() {
  const decide = vi.fn(async (input: ProviderInput) => proposalFor(input));
  const review = vi.fn<(input: ReviewInput) => Promise<typeof approval>>().mockResolvedValue(approval);
  const service = new SupportService({ decide, review }); const { id } = service.open();
  const payload = (revision = 0, message = "The Wi-Fi is not working"): SendInput => ({ revision, message, requestId: randomUUID() });
  return { service, decide, review, id, payload };
}
describe("natural response service", () => {
  it("continues an unanswered Wi-Fi check without recording another attempt or opening a ticket", async () => {
    const { service, id, decide, payload } = harness();
    await service.send(id, payload());
    decide.mockImplementationOnce(async (input) => proposalFor(input, "wifi"));
    const repeated = await service.send(id, payload(1, "I'm having Wi-Fi issues"));
    expect(repeated.reply.stepId).toBe("network");
    expect(repeated.ticket).toBeUndefined();
    expect(service.operatorTickets()).toEqual([]);
    decide.mockImplementationOnce(async (input) => proposalFor(input, "no"));
    const next = await service.send(id, payload(2, "No"));
    expect(next.reply.stepId).toBe("power");
    expect(decide.mock.calls[2][0].state.attemptedStepIds).toEqual(["network"]);
  });
  it("keeps an earlier handover intact when a separate demo conversation starts", async () => {
    const { service, id, payload } = harness();
    const old = await service.send(id, { ...payload(0, "Get help"), quickReplyId: "human" });
    expect(old.ticket).toBeDefined();
    const fresh = service.open();
    const next = await service.send(fresh.id, { ...payload(0, "Wi-Fi isn’t working"), quickReplyId: "wifi" });
    expect(next.reply.stepId).toBe("network");
    expect(next.ticket).toBeUndefined();
    expect(service.read(id)).toEqual(old);
    expect(service.operatorTickets()).toHaveLength(1);
  });
  it("bounds the entire author/review/repair operation and aborts a stalled provider", async () => {
    vi.useFakeTimers();
    try {
      const { service, id, decide, payload } = harness();
      decide.mockImplementationOnce(() => new Promise(() => {}));
      const pending = service.send(id, payload());
      await vi.advanceTimersByTimeAsync(24_001);
      expect((await pending).reply.kind).toBe("fallback");
    } finally { vi.useRealTimers(); }
  });
  it("does not advance or leak either draft after two failed repair attempts", async () => {
    const { service, id, decide, review, payload } = harness();
    decide.mockImplementation(async (input) => ({ ...proposalFor(input, "wifi", "Please open and rewire the router."), actionId: "factory_reset" as never }));
    const view = await service.send(id, payload());
    expect(view.reply.kind).toBe("fallback"); expect(decide).toHaveBeenCalledTimes(2);
    expect(review).not.toHaveBeenCalled(); expect(JSON.stringify(view)).not.toContain("rewire");
  });
  it("accepts independently reviewed, authored wording without exact template matching", async () => {
    const { service, id, decide, review, payload } = harness();
    decide.mockImplementationOnce(async (input) => proposalFor(input, "wifi", "Sorry you’re having trouble. Does Courtyard-Guest show up in your Wi-Fi list?"));
    const view = await service.send(id, payload());
    expect(view.reply.message).toContain("show up in your Wi-Fi list");
    expect(view.reply.stepId).toBe("network"); expect(review).toHaveBeenCalledOnce();
    expect(view.reply.quickReplies.map((item) => item.id)).toEqual(["yes", "no", "human"]);
  });
  it("also authors responses to explicit quick replies, with an enforced intent", async () => {
    const { service, id, decide, review, payload } = harness();
    await service.send(id, { ...payload(0, "Wi-Fi isn’t working"), quickReplyId: "wifi" });
    expect(decide.mock.calls[0][0].forcedIntent).toBe("wifi"); expect(review).toHaveBeenCalledOnce();
  });
  it("lets Gemini author a greeting and a fact answer while preserving the active procedure", async () => {
    const { service, id, decide, payload } = harness();
    decide.mockImplementationOnce(async (input) => proposalFor(input, "greeting", "Hello there! How can I make your stay easier?"));
    expect((await service.send(id, payload(0, "Hello Ramu Kaaka"))).reply.message).toContain("make your stay easier");
    await service.send(id, payload(1));
    decide.mockImplementationOnce(async (input) => ({ ...proposalFor(input, "answer", "You’ll find the router beside the TV."), factIds: ["router.location"] }));
    expect((await service.send(id, payload(2, "Where is the router?"))).reply.sourceIds).toEqual(["wifi.router"]);
    decide.mockImplementationOnce(async (input) => proposalFor(input, "yes"));
    await service.send(id, payload(3, "Yes, I see the network"));
    expect(decide.mock.calls[3][0].state.attemptedStepIds).toEqual(["network"]);
  });
  it("rejects an undeclared credential and repairs once without truncating", async () => {
    const { service, id, decide, review, payload } = harness();
    decide.mockImplementationOnce(async (input) => ({ ...proposalFor(input), factIds: [] }));
    decide.mockImplementationOnce(async (input) => proposalFor(input, "wifi", "Can you see the apartment’s Wi-Fi network?"));
    const view = await service.send(id, payload());
    expect(decide.mock.calls[1][0].repair?.issues).toContain("undeclared_fact");
    expect(review).toHaveBeenCalledOnce(); expect(view.reply.kind).toBe("question");
  });
  it.each(["factsSupported", "actionSupported", "claimsSupported", "intentSupported", "oneStep"] as const)("fails closed on a rejected %s review, even with valid IDs", async (flag) => {
    const { service, id, decide, review, payload } = harness();
    review.mockResolvedValue({ ...approval, [flag]: false });
    const view = await service.send(id, payload());
    expect(view.reply.kind).toBe("fallback"); expect(decide).toHaveBeenCalledTimes(2);
    review.mockResolvedValue(approval); await service.send(id, payload(1));
    expect(decide.mock.calls[2][0].state.attemptedStepIds).toEqual([]);
  });
  it("never displays unsafe candidate text, raw provider errors or a missing reviewer", async () => {
    const { service, id, decide, review, payload } = harness();
    decide.mockImplementation(async (input) => proposalFor(input, "wifi", "The router is in the bedroom and a technician was dispatched."));
    review.mockRejectedValue(new Error("private key"));
    const view = await service.send(id, payload());
    expect(JSON.stringify(view)).not.toMatch(/bedroom|dispatched|private key/u); expect(view.reply.kind).toBe("fallback");
  });
  it("rejects unoffered replies, forged metadata, overlapping sends and stale revisions", async () => {
    const { service, id, payload } = harness();
    await expect(service.send(id, { ...payload(), quickReplyId: "fixed" })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.send(id, { ...payload(), state: {} })).rejects.toMatchObject({ code: "invalid" });
    const sending = service.send(id, payload());
    await expect(service.send(id, payload())).rejects.toMatchObject({ code: "busy" }); await sending;
    await expect(service.send(id, payload())).rejects.toMatchObject({ code: "stale" });
  });
  it("deduplicates generation/review and isolates session copies", async () => {
    const { service, id, decide, review, payload } = harness(); const input = payload();
    const [first, second] = await Promise.all([service.send(id, input), service.send(id, input)]);
    expect(first).toEqual(second); expect(await service.send(id, input)).toEqual(first);
    expect(decide).toHaveBeenCalledOnce(); expect(review).toHaveBeenCalledOnce();
    first.messages.splice(0); expect(service.read(id).messages).toHaveLength(3);
    expect(service.open().view.messages).toHaveLength(1);
  });
  it("replays an approved authored reply immediately without provider calls or state changes", async () => {
    const { service, id, decide, review, payload } = harness();
    decide.mockImplementationOnce(async (input) => proposalFor(input, "wifi", "Does Courtyard-Guest appear in your Wi-Fi list?"));
    const original = await service.send(id, payload());
    decide.mockClear(); review.mockClear();
    const repeated = await service.send(id, payload(1, "I'm sorry, could you repeat that? I did not get you."));
    expect(repeated.reply).toEqual(original.reply);
    expect(decide).not.toHaveBeenCalled(); expect(review).not.toHaveBeenCalled();
    await service.send(id, payload(2, "No, the network is missing"));
    expect(decide.mock.calls[0][0].state).toEqual({ phase: "network", attemptedStepIds: ["network"], outcomes: [] });
  });
  it("sends safe-socket observations and corrections for reasoning without marking the step complete", async () => {
    const { service, id, decide, review, payload } = harness();
    for (const intent of ["wifi", "no", "no"] as const) {
      decide.mockImplementationOnce(async (input) => proposalFor(input, intent));
      await service.send(id, payload(service.read(id).revision, intent));
    }
    decide.mockClear(); review.mockClear();
    for (const text of ["yeah it seems fine I don't see any sparks or anything", "but I just said that I do not see any sparks"]) {
      decide.mockImplementationOnce(async (input) => proposalFor(input, "clarify", "Have you switched that socket on yet?"));
      expect((await service.send(id, payload(service.read(id).revision, text))).reply.kind).not.toBe("urgent");
    }
    expect(decide).toHaveBeenCalledTimes(2); expect(review).toHaveBeenCalledTimes(2);
    for (const [input] of decide.mock.calls) {
      expect(input.state.phase).toBe("switch");
      expect(input.state.attemptedStepIds).toEqual(["network", "power", "switch"]);
      expect(input.state.outcomes).not.toContainEqual(expect.objectContaining({ outcome: "done" }));
    }
  });
  it("recovers a legacy false alarm on explicit correction but keeps actual danger latched", async () => {
    const { service, id, decide, payload } = harness();
    // Simulate the old keyword detector's stored false emergency.
    decide.mockImplementationOnce(async (input) => proposalFor(input, "urgent"));
    await service.send(id, payload(0, "I do not see any sparks"));
    decide.mockImplementationOnce(async (input) => proposalFor(input, "clarify", "What would you like help with?"));
    expect((await service.send(id, payload(1, "I said there are no sparks"))).reply.kind).not.toBe("urgent");
    expect(decide.mock.calls[1][0].state.phase).toBe("start");
    await service.send(id, payload(2, "Now there are sparks"));
    const count = decide.mock.calls.length;
    expect((await service.send(id, payload(3, "There are no sparks now"))).reply.kind).toBe("urgent");
    expect(decide).toHaveBeenCalledTimes(count);
  });
  it("keeps emergency guidance available without generation or review", async () => {
    const { service, id, decide, review, payload } = harness();
    expect((await service.send(id, payload(0, "There are sparks at the router"))).reply.kind).toBe("urgent");
    expect(decide).not.toHaveBeenCalled(); expect(review).not.toHaveBeenCalled();
  });
  it("keeps offered actions usable with a safe deterministic fallback when the provider fails", async () => {
    const { service, id, decide, payload } = harness(); decide.mockRejectedValue(new Error("offline"));
    const view = await service.send(id, { ...payload(0, "Wi-Fi isn’t working"), quickReplyId: "wifi" });
    expect(view.reply.stepId).toBe("network");
  });
  it("preserves state over echo, repeat, goodbye and resumed voice/text", async () => {
    const { service, id, decide, payload } = harness();
    let view = service.read(id);
    for (const action of ["wifi", "no", "no"] as const) {
      const button = view.reply.quickReplies.find((item) => item.id === action)!;
      view = await service.send(id, { ...payload(view.revision, button.label), quickReplyId: action });
    }
    const instruction = view.reply.message;
    view = await service.send(id, payload(3, instruction));
    for (const [intent, text] of [["repeat", "no just tell me what you said earlier"], ["goodbye", "okay bye"], ["done", "I’m back; I tried it now"]] as [Intent, string][]) {
      decide.mockImplementationOnce(async (input) => proposalFor(input, intent));
      view = await service.send(id, { ...payload(view.revision, text), channel: intent === "goodbye" ? "text" : "voice" });
    }
    expect(view.reply.kind).toBe("resolution_check");
    expect(decide.mock.calls.at(-1)![0].state.attemptedStepIds).toEqual(["network", "power", "switch"]);
    expect(view.messages.filter((item) => item.role === "guest")).toHaveLength(7);
  });
  it("expires idle sessions honestly", async () => {
    let now = 0; const service = new SupportService({ decide: vi.fn(), review: vi.fn() }, () => now); const { id } = service.open(); now = 3_600_001;
    await expect(service.send(id, { requestId: randomUUID(), revision: 0, message: "Hello" })).rejects.toMatchObject({ code: "expired" });
    expect(service.open(id).id).not.toBe(id);
  });
});
