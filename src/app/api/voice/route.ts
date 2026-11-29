import { DEFAULT_GEMINI_MODEL, GeminiReasoner } from "../../../lib/providers/gemini";
import { grootPattern, grootPatterns, grootSound, shapeGrootAudio, type GrootExpression } from "../../../lib/voice/groot";
import { isAssistantId } from "../../../lib/assistants";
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
    if (!body || !["token", "speech"].includes(body.action) || Object.keys(body).some((key) => !["action", "messageId", "assistant"].includes(key))) throw new ChatError("invalid");
    if (body.assistant !== undefined && !isAssistantId(body.assistant)) throw new ChatError("invalid");
    const assistant = body.assistant ?? "ramu";
    const voiceIds = { ramu: process.env.GRADIUM_VOICE_ID_RAMU_KAAKA || process.env.GRADIUM_VOICE_ID, stayce: process.env.GRADIUM_VOICE_ID_STAYCE, groot: process.env.GRADIUM_VOICE_ID_GROOT };
    const voiceId = voiceIds[assistant as keyof typeof voiceIds];
    if (body.action === "speech" && assistant !== "ramu" && !voiceId?.trim()) return Response.json({ code: "unavailable" }, { status: 503, headers });
    const message = body.action === "speech" ? view.messages.find((item) => item.id === body.messageId && item.role === "assistant") : undefined;
    if (body.action === "speech" && !message) throw new ChatError("invalid");
    const now = Date.now();
    for (const [key, value] of limits) if (now - value.start >= 60_000) limits.delete(key);
    const limit = limits.get(id) ?? { start: now, count: 0 };
    if (limit.count >= 12) throw new ChatError("limit");
    limit.count++; limits.set(id, limit);
    const provider = new Gradium({ apiKey: process.env.GRADIUM_API_KEY, voiceId });
    if (body.action === "token") return Response.json(await provider.token(request.signal), { headers });
    const pattern = assistant === "groot" ? grootPattern(message!) : null;
    let expression: GrootExpression | undefined;
    if (pattern) {
      const index = view.messages.indexOf(message!);
      try {
        expression = await new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, timeoutMs: 4000 }).expressGroot({
          response: message!.text,
          context: view.messages.slice(Math.max(0, index - 4), index).map(({ role, text }) => ({ role, text: text.slice(0, 1000) })),
        }, request.signal);
      } catch {
        request.signal.throwIfAborted();
        // Meaning analysis is optional; never lose the approved support answer.
      }
    }
    const spec = expression ? grootSound(expression) : pattern ? grootPatterns[pattern] : null;
    const audio = spec
      ? await provider.speak(spec.text, request.signal, "pcm_48000", { temp: 0, padding_bonus: spec.padding })
      : await provider.speak(message!.text, request.signal, "pcm_48000");
    if (pattern) {
      // Bound synthesis output while reading rather than allocating an unbounded body.
      const reader = audio.body!.getReader();
      const chunks: Uint8Array[] = []; let length = 0;
      try {
        while (true) {
          request.signal.throwIfAborted();
          const { value, done } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > 48000 * 2 * 15) throw new Error("Groot audio too long");
          chunks.push(value);
        }
      } finally { await reader.cancel(); reader.releaseLock(); }
      const bytes = new Uint8Array(length); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      return new Response(shapeGrootAudio(bytes.buffer, expression ?? pattern), { headers: { ...headers, "Content-Type": "audio/pcm", "X-Audio-Sample-Rate": "48000" } });
    }
    return new Response(audio.body, { headers: { ...headers, "Content-Type": "audio/pcm", "X-Audio-Sample-Rate": "48000" } });
  } catch (error) {
    const code = error instanceof ChatError ? error.code : "unavailable";
    return Response.json({ code }, { status: code === "expired" ? 409 : code === "invalid" ? 400 : code === "limit" ? 429 : 503, headers });
  }
}
