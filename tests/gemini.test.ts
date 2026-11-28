// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { GeminiReasoner } from "../src/lib/providers/gemini";
import { choicesFor, initialState } from "../src/lib/support/procedure";

const state = initialState();
const input = { message: "Wi-Fi is down", state, history: [], choices: choicesFor(state) };
function envelope(output: string, finishReason = "STOP") {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ text: output }] } }] });
}
describe("Gemini adapter (mock transport only)", () => {
  it("requests structured output with a server header key and includes grounding/context", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(input.choices[0])));
    const adapter = new GeminiReasoner({ apiKey: "fictional-secret", model: "configured-model", fetcher });
    expect(await adapter.decide(input)).toEqual(input.choices[0]);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/configured-model:generateContent");
    expect(url).not.toContain("fictional-secret");
    expect(options?.headers).toMatchObject({ "x-goog-api-key": "fictional-secret" });
    const body = JSON.parse(options?.body as string);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema.required).toEqual(["intent", "reply"]);
    expect(body.systemInstruction.parts[0].text).toContain("Courtyard-Guest");
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual(input);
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
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(JSON.stringify(input.choices[0])));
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
