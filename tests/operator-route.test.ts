// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { ChatError } from "../src/lib/support/service";
const service = vi.hoisted(() => ({ operatorTickets: vi.fn(), operatorIncidents: vi.fn(), operatorAutomation: vi.fn(), updateIncident: vi.fn(), associateIncident: vi.fn(), updateTicket: vi.fn() }));
vi.mock("../src/lib/server", () => ({ support: service }));
import { GET, POST } from "../src/app/api/operator/route";
const token = "test-operator-token-at-least-24-chars";
function request(method = "GET", body = "{}", auth = token, host = "localhost:3000", origin = `http://${host}`) {
  return new Request(`http://${host}/api/operator`, { method, headers: { Authorization: `Bearer ${auth}`, Origin: origin, "Content-Type": "application/json" }, ...(method === "POST" ? { body } : {}) });
}
beforeEach(() => { vi.stubEnv("OPERATOR_TOKEN", token); service.operatorTickets.mockReturnValue([]); service.updateTicket.mockReturnValue({ status: "in_progress" }); });
afterEach(() => vi.unstubAllEnvs());
it("requires a separate secret, rejects guest-cookie-only access, and fails closed if unconfigured", async () => {
  expect((await GET(request("GET", "{}", ""))).status).toBe(403);
  expect((await GET(new Request("http://localhost:3000/api/operator", { headers: { cookie: "guest-support-session=guest" } }))).status).toBe(403);
  vi.stubEnv("OPERATOR_TOKEN", ""); expect((await GET(request())).status).toBe(403);
  expect(service.operatorTickets).not.toHaveBeenCalled();
});
it("rejects non-local and cross-origin mutations before touching tickets", async () => {
  expect((await GET(request("GET", "{}", token, "example.com"))).status).toBe(403);
  expect((await POST(request("POST", "{}", token, "localhost:3000", "https://other.example"))).status).toBe(403);
  expect(service.updateTicket).not.toHaveBeenCalled();
});
it("allows authorized local reads/updates and disables caching", async () => {
  const read = await GET(request()); expect(read.status).toBe(200); expect(read.headers.get("cache-control")).toBe("no-store");
  expect((await POST(request("POST", '{"id":"demo"}'))).status).toBe(200);
  expect(service.updateTicket).toHaveBeenCalledWith({ id: "demo" });
});
it("rejects malformed/oversized updates and keeps persistence errors private", async () => {
  expect((await POST(request("POST", "not json"))).status).toBe(400);
  expect((await POST(request("POST", "x".repeat(1025)))).status).toBe(400);
  service.updateTicket.mockImplementationOnce(() => { throw new ChatError("stale"); });
  expect((await POST(request("POST"))).status).toBe(409);
  service.updateTicket.mockImplementationOnce(() => { throw new Error("private disk path"); });
  const response = await POST(request("POST")); expect(response.status).toBe(503); expect(await response.json()).toEqual({ code: "unavailable" });
});

it("protects incident reads/mutations with the existing operator boundary", async () => {
  service.operatorIncidents.mockReturnValue([{ id: "seed" }]);
  const board = await GET(new Request("http://localhost:3000/api/operator?board=1", { headers: { Authorization: `Bearer ${token}` } }));
  expect(await board.json()).toMatchObject({ tickets: [], incidents: [{ id: "seed" }] });
  for (const action of ["incident", "associate"]) {
    expect((await POST(request("POST", JSON.stringify({ action }), ""))).status).toBe(403);
    expect((await POST(request("POST", JSON.stringify({ action }), token, "localhost:3000", "https://other.example"))).status).toBe(403);
  }
  expect(service.updateIncident).not.toHaveBeenCalled(); expect(service.associateIncident).not.toHaveBeenCalled();
  service.updateIncident.mockReturnValue({ status: "restored" }); service.associateIncident.mockReturnValue({ incidentId: "seed" });
  expect((await POST(request("POST", '{"action":"incident"}'))).status).toBe(200);
  expect((await POST(request("POST", '{"action":"associate"}'))).status).toBe(200);
  expect(service.updateIncident).toHaveBeenCalledWith({ action: "incident" });
  expect(service.associateIncident).toHaveBeenCalledWith({ action: "associate" });
});
