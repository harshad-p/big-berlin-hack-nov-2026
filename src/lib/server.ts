import "server-only";
import { GeminiReasoner } from "./providers/gemini";
import { SupportService } from "./support/service";

// One process only. Survives development module reloads, not server restarts.
const globalSupport = globalThis as typeof globalThis & { guestSupport?: SupportService };
export const support = globalSupport.guestSupport ??= new SupportService(new GeminiReasoner({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL,
}));
