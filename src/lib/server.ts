import "server-only";
import { GeminiReasoner } from "./providers/gemini";
import { SupportService } from "./support/service";

// One process only. Survives development module reloads, not server restarts.
const globalSupport = globalThis as typeof globalThis & { guestSupport?: SupportService };
const reasoner = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL });
export const support = globalSupport.guestSupport ??= new SupportService(reasoner);

// Refresh behavior and provider prompts during dev hot reload without dropping
// guest history. Session-shape changes still require a restart.
if (process.env.NODE_ENV === "development") {
  Object.setPrototypeOf(support, SupportService.prototype);
  support.refreshReasoner(reasoner);
}
