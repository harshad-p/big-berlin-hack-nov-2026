// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { Gradium } from "../src/lib/providers/gradium";

describe("Gradium server adapter", () => {
  it("exchanges the server key for a single-use token", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ token: "temporary", expires_at: "2099-01-01T00:00:00Z" }));
    expect(await new Gradium({ apiKey: "server-secret" }, transport).token()).toMatchObject({ token: "temporary" });
    expect(transport.mock.calls[0][1]?.headers).toEqual({ "x-api-key": "server-secret" });
  });
  it("synthesizes only the supplied validated response with cancellation", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response("wav", { headers: { "Content-Type": "audio/wav" } }));
    const controller = new AbortController();
    await new Gradium({ apiKey: "secret", voiceId: "configured-voice" }, transport).speak("Is it working?", controller.signal);
    expect(JSON.parse(transport.mock.calls[0][1]!.body as string)).toEqual({ text: "Is it working?", voice_id: "configured-voice", output_format: "wav", only_audio: true });
    controller.abort(); expect(transport.mock.calls[0][1]!.signal?.aborted).toBe(true);
  });
  it("rejects missing keys, malformed/expired tokens, provider failures and non-audio", async () => {
    const transport = vi.fn<typeof fetch>();
    await expect(new Gradium({}, transport).token()).rejects.toThrow("Voice unavailable");
    expect(transport).not.toHaveBeenCalled();
    for (const body of [{}, { token: "expired", expires_at: "2000-01-01" }]) {
      transport.mockResolvedValueOnce(Response.json(body));
      await expect(new Gradium({ apiKey: "secret" }, transport).token()).rejects.toThrow();
    }
    transport.mockResolvedValueOnce(new Response("secret", { status: 401 }));
    await expect(new Gradium({ apiKey: "secret" }, transport).token()).rejects.toThrow("Voice unavailable");
    transport.mockResolvedValueOnce(Response.json({ error: "private" }));
    await expect(new Gradium({ apiKey: "secret" }, transport).speak("Hello")).rejects.toThrow("Voice unavailable");
  });
});
