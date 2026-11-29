// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const { service, cookieStore, provider, meaning } = vi.hoisted(() => ({
  meaning: vi.fn(),
  service: { read: vi.fn() }, cookieStore: { get: vi.fn() }, provider: { token: vi.fn(), speak: vi.fn(), config: vi.fn() },
}));
vi.mock("../src/lib/providers/gemini", () => ({ DEFAULT_GEMINI_MODEL: "fake", GeminiReasoner: class { expressGroot = meaning; } }));
vi.mock("../src/lib/server", () => ({ support: service }));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("../src/lib/providers/gradium", () => ({ Gradium: class { constructor(config: unknown) { provider.config(config); } token = provider.token; speak = provider.speak; } }));
import { POST } from "../src/app/api/voice/route";
import { ChatError } from "../src/lib/support/service";
function request(body: object = { action: "token" }, host = "localhost:3000", origin = `http://${host}`) {
  return new Request(`http://${host}/api/voice`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
beforeEach(() => {
  vi.clearAllMocks(); meaning.mockRejectedValue(new Error("Analysis unavailable")); cookieStore.get.mockReturnValue({ value: crypto.randomUUID() });
  service.read.mockReturnValue({ messages: [{ id: "reply", role: "assistant", text: "Is it working?" }, { id: "guest", role: "guest", text: "untrusted" }] });
  provider.token.mockResolvedValue({ token: "temporary", expires_at: "2099-01-01" });
  provider.speak.mockImplementation(async () => new Response(new Uint8Array([0, 64, 0, 64]), { headers: { "Content-Type": "audio/wav" } }));
});
describe("voice HTTP boundary", () => {
  it("uses the existing cookie and never caches tokens", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toBe("no-store");
    expect(service.read).toHaveBeenCalledWith(cookieStore.get().value);
    expect(await response.json()).toMatchObject({ token: "temporary" });
  });
  it("rejects cross-origin and hosted access before provider spending", async () => {
    expect((await POST(request({}, "localhost:3000", "http://other.example"))).status).toBe(403);
    expect((await POST(request({}, "demo.example"))).status).toBe(403);
    expect(provider.token).not.toHaveBeenCalled();
  });
  it("rejects missing and expired sessions without creating another", async () => {
    cookieStore.get.mockReturnValueOnce(undefined);
    expect((await POST(request())).status).toBe(409);
    service.read.mockImplementationOnce(() => { throw new ChatError("expired"); });
    expect((await POST(request())).status).toBe(409);
    expect(provider.token).not.toHaveBeenCalled();
  });
  it("speaks a server-owned assistant message, rejecting guest text and arbitrary synthesis", async () => {
    expect((await POST(request({ action: "speech", messageId: "reply" }))).status).toBe(200);
    expect(provider.speak).toHaveBeenCalledWith("Is it working?", expect.any(AbortSignal), "pcm_48000");
    expect((await POST(request({ action: "speech", messageId: "guest" }))).status).toBe(400);
    expect((await POST(request({ action: "speech", messageId: "reply", text: "arbitrary" }))).status).toBe(400);
    expect((await POST(request({ action: "token", padding: "x".repeat(1024) }))).status).toBe(400);
    expect(provider.speak).toHaveBeenCalledOnce();
  });
  it("forwards first PCM bytes before EOF and propagates cancellation", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array([0, 64])); }, cancel });
    provider.speak.mockResolvedValueOnce(new Response(body, { headers: { "Content-Type": "application/octet-stream" } }));
    const response = await POST(request({ action: "speech", messageId: "reply" }));
    expect(response.headers.get("content-type")).toBe("audio/pcm");
    expect(response.headers.get("x-audio-sample-rate")).toBe("48000");
    const reader = response.body!.getReader();
    expect((await reader.read()).value).toEqual(new Uint8Array([0, 64]));
    await reader.cancel(); expect(cancel).toHaveBeenCalledOnce();
  });
  it("limits requests per session and hides raw provider failures", async () => {
    provider.token.mockRejectedValueOnce(new Error("secret key"));
    const failed = await POST(request()); expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ code: "unavailable" });
    for (let i = 1; i < 12; i++) expect((await POST(request())).status).toBe(200);
    expect((await POST(request())).status).toBe(429);
    expect(provider.token).toHaveBeenCalledTimes(12);
  });
});

it("uses the same configured demo cookie name as chat", async () => {
  vi.stubEnv("SUPPORT_COOKIE_NAME", "guest-support-m4-isolated");
  try {
    expect((await POST(request())).status).toBe(200);
    expect(cookieStore.get).toHaveBeenLastCalledWith("guest-support-m4-isolated");
  } finally { vi.unstubAllEnvs(); }
});

 it("selects only server-configured Trinity voices and rejects arbitrary voice IDs", async () => {
  vi.stubEnv("GRADIUM_VOICE_ID_STAYCE", "stayce-test");
  vi.stubEnv("GRADIUM_VOICE_ID_GROOT", "groot-test");
  vi.stubEnv("GRADIUM_VOICE_ID_RAMU_KAAKA", "ramu-test");
  try {
    for (const [assistant, voiceId] of [["ramu", "ramu-test"], ["stayce", "stayce-test"], ["groot", "groot-test"]]) {
      expect((await POST(request({ action: "speech", messageId: "reply", assistant }))).status).toBe(200);
      expect(provider.config).toHaveBeenLastCalledWith(expect.objectContaining({ voiceId }));
    }
    expect((await POST(request({ action: "speech", messageId: "reply", assistant: "arbitrary-id" }))).status).toBe(400);
    vi.stubEnv("GRADIUM_VOICE_ID_STAYCE", "");
    expect((await POST(request({ action: "speech", messageId: "reply", assistant: "stayce" }))).status).toBe(503);
    expect(provider.speak).toHaveBeenCalledTimes(3);
  } finally { vi.unstubAllEnvs(); }
});

 it("maps Groot meaning to expressive speech while preserving normal safety wording", async () => {
  vi.stubEnv("GRADIUM_VOICE_ID_GROOT", "groot-test");
  try {
    service.read.mockReturnValue({ messages: [{ id: "q", role: "assistant", text: "Is Wi-Fi working?", reply: { kind: "question" } }] });
    const response = await POST(request({ action: "speech", messageId: "q", assistant: "groot" }));
    expect(response.status).toBe(200);
    expect(provider.speak).toHaveBeenLastCalledWith("I am Groot?", expect.any(AbortSignal), "pcm_48000", { temp: 0, padding_bonus: 0.4 });
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
    service.read.mockReturnValue({ messages: [{ id: "urgent", role: "assistant", text: "Move away from the sparks.", reply: { kind: "urgent" } }] });
    expect((await POST(request({ action: "speech", messageId: "urgent", assistant: "groot" }))).status).toBe(200);
    expect(provider.speak).toHaveBeenLastCalledWith("Move away from the sparks.", expect.any(AbortSignal), "pcm_48000");
  } finally { vi.unstubAllEnvs(); }
});

it("uses each approved message meaning and only earlier session context for Groot", async () => {
  vi.stubEnv("GRADIUM_VOICE_ID_GROOT", "groot-test");
  const expression = { emotion: "empathy", pitch: [0.9, 0.8, 0.7, 0.6], emphasis: [0.7, 0.8, 1, 0.5], padding: 1.7, gain: 0.6 };
  meaning.mockResolvedValue(expression);
  service.read.mockReturnValue({ messages: [
    { id: "guest", role: "guest", text: "I'm tired of trying." },
    { id: "reply", role: "assistant", text: "Would you like me to get help?", reply: { kind: "question" } },
    { id: "future", role: "guest", text: "Later message" },
  ] });
  try {
    expect((await POST(request({ action: "speech", messageId: "reply", assistant: "groot" }))).status).toBe(200);
    expect(meaning).toHaveBeenCalledWith({ response: "Would you like me to get help?", context: [{ role: "guest", text: "I'm tired of trying." }] }, expect.any(AbortSignal));
    expect(provider.speak).toHaveBeenCalledWith("I... am Groot.", expect.any(AbortSignal), "pcm_48000", { temp: 0, padding_bonus: 1.7 });
    meaning.mockClear();
    service.read.mockReturnValue({ messages: [{ id: "urgent", role: "assistant", text: "Move away.", reply: { kind: "urgent" } }] });
    await POST(request({ action: "speech", messageId: "urgent", assistant: "groot" }));
    await POST(request({ action: "speech", messageId: "urgent", assistant: "ramu" }));
    expect(meaning).not.toHaveBeenCalled();
  } finally { vi.unstubAllEnvs(); }
});
