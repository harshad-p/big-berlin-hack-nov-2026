import { timingSafeEqual } from "node:crypto";
import { support } from "../../../lib/server";
import { ChatError } from "../../../lib/support/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
function authorized(request: Request, mutation = false) {
  const url = new URL(request.url);
  const origin = `${url.protocol}//${request.headers.get("host") ?? url.host}`;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)) return false;
  if (mutation && request.headers.get("origin") !== origin) return false;
  const token = process.env.OPERATOR_TOKEN;
  const supplied = request.headers.get("authorization") ?? "";
  if (!token || token.length < 24) return false;
  const expected = Buffer.from(`Bearer ${token}`);
  const actual = Buffer.from(supplied);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ code: "forbidden" }, { status: 403, headers });
  try { return Response.json(new URL(request.url).searchParams.get("board") === "1"
    ? { tickets: support.operatorTickets(), incidents: support.operatorIncidents(), automation: { ...support.operatorAutomation(), enabled: process.env.OUTAGE_AUTOMATION_ENABLED === "true", replay: process.env.OUTAGE_DEMO_REPLAY === "true", fastDemo: process.env.OUTAGE_DEMO_REPLAY === "true" && process.env.OUTAGE_DEMO_FAST === "true" } } : support.operatorTickets(), { headers }); }
  catch { return Response.json({ code: "unavailable" }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  if (!authorized(request, true)) return Response.json({ code: "forbidden" }, { status: 403, headers });
  try {
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ChatError("invalid");
    const body = await request.text();
    if (body.length > 1024) throw new ChatError("invalid");
    let input: unknown;
    try { input = JSON.parse(body); } catch { throw new ChatError("invalid"); }
    const action = (input as { action?: unknown } | null)?.action;
    return Response.json(action === "incident" ? support.updateIncident(input)
      : action === "associate" ? support.associateIncident(input) : support.updateTicket(input), { headers });
  } catch (error) {
    const code = error instanceof ChatError ? error.code : "unavailable";
    return Response.json({ code }, { status: code === "stale" ? 409 : code === "invalid" ? 400 : 503, headers });
  }
}
