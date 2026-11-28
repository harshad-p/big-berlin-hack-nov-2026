// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const { service, cookieStore, provider } = vi.hoisted(() => ({
  service: { read: vi.fn() }, cookieStore: { get: vi.fn() }, provider: { token: vi.fn(), speak: vi.fn() },
}));
vi.mock("../src/lib/server", () => ({ support: service }));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("../src/lib/providers/gradium", () => ({ Gradium: class { token = provider.token; speak = provider.speak; } }));
import { POST } from "../src/app/api/voice/route";
import { ChatError } from "../src/lib/support/service";
function request(body: object = { action: "token" }, host = "localhost:3000", origin = `http://${host}`) {
  return new Request(`http://${host}/api/voice`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
beforeEach(() => {
  vi.clearAllMocks(); cookieStore.get.mockReturnValue({ value: crypto.randomUUID() });
  service.read.mockReturnValue({ messages: [{ id: "reply", role: "assistant", text: "Is it working?" }, { id: "guest", role: "guest", text: "untrusted" }] });
  provider.token.mockResolvedValue({ token: "temporary", expires_at: "2099-01-01" });
  provider.speak.mockImplementation(async () => new Response("wav", { headers: { "Content-Type": "audio/wav" } }));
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
    expect(provider.speak).toHaveBeenCalledWith("Is it working?", expect.any(AbortSignal));
    expect((await POST(request({ action: "speech", messageId: "guest" }))).status).toBe(400);
    expect((await POST(request({ action: "speech", messageId: "reply", text: "arbitrary" }))).status).toBe(400);
    expect((await POST(request({ action: "token", padding: "x".repeat(1024) }))).status).toBe(400);
    expect(provider.speak).toHaveBeenCalledOnce();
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
