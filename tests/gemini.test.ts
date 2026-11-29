// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_GEMINI_MODEL, DEFAULT_REPAIR_MODEL, DEFAULT_REVIEW_MODEL, GeminiReasoner } from "../src/lib/providers/gemini";
import { approval, proposalFor } from "./helpers/natural";
import { authoringContext, inspectProposal } from "../src/lib/support/response-policy";
import { choicesFor, initialState } from "../src/lib/support/procedure";

const state = initialState();
const input = { message: "Wi-Fi is down", state, history: [], choices: choicesFor(state) };
function envelope(output: string, finishReason = "STOP") {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ text: output }] } }] });
}
describe("Gemini adapter (mock transport only)", () => {
  it("reviews the complete candidate against declared facts and the permitted action in a separate call", async () => {
    const reviewInput = inspectProposal(proposalFor(input), input).review!;
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(approval)));
    expect(await new GeminiReasoner({ apiKey: "fake", model: "fake", fetcher }).review(reviewInput)).toEqual(approval);
    const body = JSON.parse(fetcher.mock.calls[0][1]!.body as string);
    expect(body.systemInstruction.parts[0].text).toContain("EVERY actual apartment");
    expect(body.systemInstruction.parts[0].text).toContain("valid fact ID does NOT");
    expect(body.generationConfig.responseJsonSchema.required).toEqual(Object.keys(approval));
  });
  it("requests structured output with a server header key and includes grounding/context", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(proposalFor(input))));
    const adapter = new GeminiReasoner({ apiKey: "fictional-secret", model: "configured-model", fetcher });
    expect(await adapter.decide(input)).toEqual(proposalFor(input));
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/configured-model:generateContent");
    expect(url).not.toContain("fictional-secret");
    expect(options?.headers).toMatchObject({ "x-goog-api-key": "fictional-secret" });
    const body = JSON.parse(options?.body as string);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema.required).toEqual(["intent", "message", "actionId", "factIds", "guestEvidence"]);
    expect(body.systemInstruction.parts[0].text).toContain("write your own natural");
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual(authoringContext(input));
    expect(JSON.parse(body.contents[0].parts[0].text).choices).toBeUndefined();
  });
  it("sends spoken history without duplicated UI metadata to both calls", async () => {
    const history = [{ id: "opaque-id", role: "assistant" as const, text: "Does the router have a light?", reply: input.choices[0].reply }];
    const contextual = { ...input, history };
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => envelope(JSON.stringify(approval)));
    const adapter = new GeminiReasoner({ apiKey: "fake", model: "fake", fetcher });
    await adapter.decide(contextual);
    await adapter.review(inspectProposal(proposalFor(contextual), contextual).review!);
    for (const [, options] of fetcher.mock.calls) {
      const body = JSON.parse(options!.body as string);
      expect(JSON.parse(body.contents[0].parts[0].text).history).toEqual([{ role: "assistant", text: history[0].text }]);
    }
  });
  it.each([
    () => Response.json({ error: { message: "private" } }, { status: 429 }),
    () => envelope("not JSON"),
    () => envelope("{}", "MAX_TOKENS"),
    () => Response.json({ candidates: [] }),
    () => Response.json({ promptFeedback: { blockReason: "SAFETY" } }),
  ])("rejects provider errors, blocked and incomplete responses", async (response) => {
    const adapter = new GeminiReasoner({ apiKey: "fake", model: "fake", fetcher: vi.fn().mockResolvedValue(response()) });
    await expect(adapter.decide(input)).rejects.toThrow();
  });
  it.each(["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-2.5-flash"])("bounds reasoning on supported model families: %s", async (model) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(proposalFor(input))));
    await new GeminiReasoner({ apiKey: "fake", model, fetcher }).decide(input);
    const config = JSON.parse(fetcher.mock.calls[0][1]?.body as string).generationConfig;
    expect(config.thinkingConfig).toEqual(model === "gemini-2.5-flash" ? undefined : { thinkingLevel: "LOW" });
  });
  it("uses the stronger author only for rejected drafts and retains a separate reviewer", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => envelope(JSON.stringify(approval)));
    const adapter = new GeminiReasoner({ apiKey: "fake", model: DEFAULT_GEMINI_MODEL, fetcher });
    await adapter.decide(input);
    await adapter.decide({ ...input, repair: { rejected: {}, issues: ["unapproved_action"] } });
    await adapter.review(inspectProposal(proposalFor(input), input).review!);
    const models = fetcher.mock.calls.map(([url]) => String(url));
    expect(models[0]).toContain(`${DEFAULT_GEMINI_MODEL}:generateContent`);
    expect(models[1]).toContain(`${DEFAULT_REPAIR_MODEL}:generateContent`);
    expect(models[2]).toContain(`${DEFAULT_REVIEW_MODEL}:generateContent`);
  });
  it("honors an explicit repair model and rejects invalid repair configuration before transport", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => envelope("{}"));
    const repair = { ...input, repair: { rejected: {}, issues: ["factsSupported"] } };
    await new GeminiReasoner({ apiKey: "fake", model: DEFAULT_GEMINI_MODEL, repairModel: "configured-repair", fetcher }).decide(repair);
    expect(String(fetcher.mock.calls[0][0])).toContain("configured-repair:generateContent");
    fetcher.mockClear();
    await expect(new GeminiReasoner({ apiKey: "fake", model: DEFAULT_GEMINI_MODEL, repairModel: "../bad", fetcher }).decide(repair)).rejects.toThrow("Provider unavailable");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("times out and aborts without an automatic retry", async () => {
    const fetcher = vi.fn<typeof fetch>(() => new Promise(() => {}));
    const adapter = new GeminiReasoner({ apiKey: "fake", model: "fake", timeoutMs: 5, fetcher });
    await expect(adapter.decide(input)).rejects.toThrow("Provider timeout");
    expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("fails without network when credentials or model configuration are missing", async () => {
    const fetcher = vi.fn<typeof fetch>();
    for (const config of [{}, { apiKey: "fake" }, { apiKey: "fake", model: "../bad" }]) {
      await expect(new GeminiReasoner({ ...config, fetcher }).decide(input)).rejects.toThrow("Provider unavailable");
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
});

it("uses separate structured Gemini grouping and audit calls, withholding a rejected match", async () => {
  const scope = { apartmentId: "demo", providerId: "demo-provider", areaId: "berlin" };
  const groupingInput = { ticket: { id: "ticket", version: 1, createdAt: 0, scope, guestNeed: "Connected but no websites load", guestMessages: ["Connected but no websites load"] }, peers: [], reports: [] };
  const proposal = { category: "upstream_internet", reportKey: "invented", peerTicketId: null, confidence: 0.99, reason: "match", evidence: groupingInput.ticket.guestNeed };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(envelope(JSON.stringify(proposal))).mockResolvedValueOnce(envelope(JSON.stringify({ approved: false })));
  const result = await new GeminiReasoner({ apiKey: "fake", model: DEFAULT_GEMINI_MODEL, fetcher }).group(groupingInput);
  expect(result).toMatchObject({ category: "uncertain", reportKey: null, peerTicketId: null, confidence: 0 });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[1][0]).toContain(DEFAULT_REVIEW_MODEL);
});

it("directs Groot from actual meaning/context with bounded acoustic output", async () => {
  const expression = { emotion: "empathy", pitch: [0.9, 0.8, 0.72, 0.65], emphasis: [0.7, 0.8, 1, 0.6], padding: 1.8, gain: 0.6 };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(expression)));
  const reasoner = new GeminiReasoner({ apiKey: "fake", model: "fake", fetcher });
  const input = { response: "Would you like some help?", context: [{ role: "guest" as const, text: "I'm exhausted." }] };
  expect(await reasoner.expressGroot(input)).toEqual(expression);
  const body = JSON.parse(fetcher.mock.calls[0][1]!.body as string);
  expect(body.systemInstruction.parts[0].text).toContain("not one fixed preset per emotion");
  expect(JSON.parse(body.contents[0].parts[0].text)).toEqual(input);
  expect(body.generationConfig.responseJsonSchema.properties.pitch.maxItems).toBe(4);
  fetcher.mockResolvedValueOnce(envelope(JSON.stringify({ ...expression, gain: 20 })));
  await expect(reasoner.expressGroot(input)).rejects.toThrow();
  fetcher.mockResolvedValueOnce(envelope(JSON.stringify({ ...expression, text: "Say something else" })));
  await expect(reasoner.expressGroot(input)).rejects.toThrow();
});
