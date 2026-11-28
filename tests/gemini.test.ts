// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { GeminiReasoner } from "../src/lib/providers/gemini";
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
  it.each(["gemini-3.8-flash", "gemini-2.5-flash"])("bounds reasoning on supported model families: %s", async (model) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(proposalFor(input))));
    await new GeminiReasoner({ apiKey: "fake", model, fetcher }).decide(input);
    const config = JSON.parse(fetcher.mock.calls[0][1]?.body as string).generationConfig;
    expect(config.thinkingConfig).toEqual(model === "gemini-3.8-flash" ? { thinkingLevel: "LOW" } : undefined);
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
