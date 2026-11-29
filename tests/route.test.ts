// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatError } from "../src/lib/support/service";

const { service, cookieStore } = vi.hoisted(() => ({
  service: { open: vi.fn(), send: vi.fn(), read: vi.fn() },
  cookieStore: { get: vi.fn() },
}));
vi.mock("../src/lib/server", () => ({ support: service }));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
import { GET, POST } from "../src/app/api/chat/route";

function request(body = "{}", origin = "http://localhost:3000") {
  return new Request("http://localhost:3000/api/chat", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body });
}
beforeEach(() => {
  cookieStore.get.mockReturnValue({ value: "demo-session" });
  service.open.mockReturnValue({ id: "demo-session", view: { revision: 0 } });
  service.send.mockResolvedValue({ revision: 1 });
  service.read.mockReturnValue({ reply: { kind: "handover" } });
});

describe("chat HTTP boundary", () => {
  it("starts a separate demo session instead of resuming the existing ticket", async () => {
    service.open.mockReturnValueOnce({ id: "fresh-session", view: { revision: 0 } });
    const response = await POST(request(JSON.stringify({ action: "new_demo_conversation" })));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revision: 0 });
    expect(service.open).toHaveBeenCalledWith();
    expect(service.send).not.toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toContain("fresh-session");
  });
  it("rejects cross-origin, malformed and urgent-session demo restarts", async () => {
    const body = JSON.stringify({ action: "new_demo_conversation" });
    expect((await POST(request(body, "https://unrelated.example"))).status).toBe(403);
    expect((await POST(request(JSON.stringify({ action: "new_demo_conversation", sessionId: "other" })))).status).toBe(400);
    service.read.mockReturnValueOnce({ reply: { kind: "urgent" } });
    expect((await POST(request(body))).status).toBe(400);
    expect(service.open).not.toHaveBeenCalled();
  });
  it("creates an HttpOnly SameSite cookie and prohibits caching", async () => {
    const response = await GET(new Request("http://localhost:3000/api/chat"));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/iu);
    expect(response.headers.get("set-cookie")).toMatch(/SameSite=strict/iu);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("rejects cross-origin sends before calling the service", async () => {
    expect((await POST(request("{}", "https://unrelated.example"))).status).toBe(403);
    expect(service.send).not.toHaveBeenCalled();
  });
  it("accepts the incoming host when Next normalizes its internal request URL", async () => {
    const incoming = request("{}", "http://127.0.0.1:3000");
    incoming.headers.set("host", "127.0.0.1:3000");
    expect((await POST(incoming)).status).toBe(200);
    expect(service.send).toHaveBeenCalledOnce();
  });
  it("requires a session and valid bounded JSON", async () => {
    expect((await POST(request("not json"))).status).toBe(400);
    expect((await POST(request("x".repeat(8193)))).status).toBe(400);
    cookieStore.get.mockReturnValue(undefined);
    expect((await POST(request())).status).toBe(409);
    expect(service.send).not.toHaveBeenCalled();
  });
  it("does not accept client-supplied session ownership", async () => {
    await POST(request('{"sessionId":"other-session"}'));
    expect(service.send).toHaveBeenCalledWith("demo-session", { sessionId: "other-session" });
  });
  it("returns generic errors instead of raw internal or provider details", async () => {
    service.send.mockRejectedValueOnce(new Error("secret key/provider response"));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: "unavailable" });
    service.send.mockRejectedValueOnce(new ChatError("stale"));
    expect((await POST(request())).status).toBe(409);
  });
});

it("returns safety guidance with a failed handover save and no success acknowledgment", async () => {
  service.send.mockRejectedValueOnce(new ChatError("unavailable", "Move to a safe place and call 112 if there’s immediate danger."));
  const response = await POST(request());
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ code: "unavailable", safetyReply: "Move to a safe place and call 112 if there’s immediate danger." });
});

it.each(["localhost:3215", "127.0.0.1:3215", "[::1]:3215"])("sets a usable production HTTP loopback cookie for %s", async (host) => {
  vi.stubEnv("NODE_ENV", "production");
  try {
    const response = await GET(new Request(`http://${host}/api/chat`, { headers: { host } }));
    expect(response.status).toBe(200);
    const header = response.headers.get("set-cookie")!;
    expect(header).not.toMatch(/;\s*Secure(?:;|$)/iu);
    expect(header).toMatch(/HttpOnly/iu); expect(header).toMatch(/SameSite=strict/iu);
  } finally { vi.unstubAllEnvs(); }
});
it.each(["https://localhost:3215/api/chat", "https://example.test/api/chat", "http://example.test/api/chat"])("retains Secure outside HTTP loopback: %s", async (url) => {
  const response = await GET(new Request(url));
  expect(response.headers.get("set-cookie")).toMatch(/;\s*Secure(?:;|$)/iu);
});
it("does not trust forwarded headers or a remote Host to downgrade cookie transport", async () => {
  const request = new Request("http://localhost:3215/api/chat", { headers: { host: "remote.example", "x-forwarded-host": "localhost:3215", "x-forwarded-proto": "http" } });
  expect((await GET(request)).headers.get("set-cookie")).toMatch(/;\s*Secure(?:;|$)/iu);
});
it("isolates the demo cookie from the normal app and uses that same cookie for sends", async () => {
  vi.stubEnv("SUPPORT_COOKIE_NAME", "guest-support-m4-isolated");
  try {
    expect((await GET(new Request("http://127.0.0.1:3215/api/chat"))).headers.get("set-cookie")).toMatch(/^guest-support-m4-isolated=/u);
    expect(cookieStore.get).toHaveBeenLastCalledWith("guest-support-m4-isolated");
    await POST(request()); expect(cookieStore.get).toHaveBeenLastCalledWith("guest-support-m4-isolated");
  } finally { vi.unstubAllEnvs(); }
});
