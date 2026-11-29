import { cookies } from "next/headers";
import { support } from "../../../lib/server";
import { Gradium } from "../../../lib/providers/gradium";
import { ChatError } from "../../../lib/support/service";
import { sessionCookieName } from "../../../lib/session-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const limits = new Map<string, { start: number; count: number }>();

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const authority = request.headers.get("host") ?? url.host;
    const origin = `${url.protocol}//${authority}`;
    // No real stay authentication exists yet. Voice spending is local-demo only.
    if (request.headers.get("origin") !== origin || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)) return Response.json({ code: "invalid" }, { status: 403, headers });
    const id = (await cookies()).get(sessionCookieName())?.value;
    if (!id) throw new ChatError("expired");
    const view = support.read(id);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ChatError("invalid");
    if (Number(request.headers.get("content-length") ?? 0) > 1024) throw new ChatError("invalid");
    const raw = await request.text();
    if (raw.length > 1024) throw new ChatError("invalid");
    let body;
    try { body = JSON.parse(raw); } catch { throw new ChatError("invalid"); }
    if (!body || !["token", "speech"].includes(body.action) || Object.keys(body).some((key) => !["action", "messageId"].includes(key))) throw new ChatError("invalid");
    const message = body.action === "speech" ? view.messages.find((item) => item.id === body.messageId && item.role === "assistant") : undefined;
    if (body.action === "speech" && !message) throw new ChatError("invalid");
    const now = Date.now();
    for (const [key, value] of limits) if (now - value.start >= 60_000) limits.delete(key);
    const limit = limits.get(id) ?? { start: now, count: 0 };
    if (limit.count >= 12) throw new ChatError("limit");
    limit.count++; limits.set(id, limit);
    const provider = new Gradium({ apiKey: process.env.GRADIUM_API_KEY, voiceId: process.env.GRADIUM_VOICE_ID });
    if (body.action === "token") return Response.json(await provider.token(request.signal), { headers });
    const audio = await provider.speak(message!.text, request.signal, "pcm_48000");
    return new Response(audio.body, { headers: { ...headers, "Content-Type": "audio/pcm", "X-Audio-Sample-Rate": "48000" } });
  } catch (error) {
    const code = error instanceof ChatError ? error.code : "unavailable";
    return Response.json({ code }, { status: code === "expired" ? 409 : code === "invalid" ? 400 : code === "limit" ? 429 : 503, headers });
  }
}
