import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { support } from "../../../lib/server";
import { ChatError } from "../../../lib/support/service";
import { secureSessionCookie, sessionCookieName } from "../../../lib/session-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
function failure(error: unknown) {
  const code = error instanceof ChatError ? error.code : "unavailable";
  const status = code === "invalid" ? 400 : code === "limit" ? 429 : code === "unavailable" ? 503 : 409;
  return NextResponse.json({ code, ...(error instanceof ChatError && error.safetyReply ? { safetyReply: error.safetyReply } : {}) }, { status, headers });
}
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const cookieName = sessionCookieName();
    const { id, view } = support.open(cookieStore.get(cookieName)?.value);
    const response = NextResponse.json(view, { headers });
    response.cookies.set(cookieName, id, { httpOnly: true, sameSite: "strict", secure: secureSessionCookie(request), path: "/", maxAge: 30 * 24 * 3600 });
    return response;
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    // Demo session cookie is not authentication; reject cross-site mutations.
    // Next may normalize request.url to localhost while the browser uses
    // 127.0.0.1. Host is the actual incoming authority; do not trust forwarded hosts.
    const url = new URL(request.url);
    const origin = `${url.protocol}//${request.headers.get("host") ?? url.host}`;
    if (request.headers.get("origin") !== origin) return NextResponse.json({ code: "invalid" }, { status: 403, headers });
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ChatError("invalid");
    if (Number(request.headers.get("content-length") ?? 0) > 8192) throw new ChatError("invalid");
    const body = await request.text();
    if (body.length > 8192) throw new ChatError("invalid");
    let input: unknown;
    try { input = JSON.parse(body); } catch { throw new ChatError("invalid"); }
    const id = (await cookies()).get(sessionCookieName())?.value;
    if (!id) throw new ChatError("expired");
    if (typeof input === "object" && input !== null && "action" in input && input.action === "new_demo_conversation") {
      if (Object.keys(input).length !== 1 || support.read(id).reply.kind === "urgent") throw new ChatError("invalid");
      // Detach this browser from the earlier case; never erase its history or
      // reset exhausted checks inside an existing support request.
      const fresh = support.open();
      const response = NextResponse.json(fresh.view, { headers });
      response.cookies.set(sessionCookieName(), fresh.id, { httpOnly: true, sameSite: "strict", secure: secureSessionCookie(request), path: "/", maxAge: 30 * 24 * 3600 });
      return response;
    }
    return NextResponse.json(await support.send(id, input), { headers });
  } catch (error) { return failure(error); }
}
