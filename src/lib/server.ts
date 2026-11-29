import "server-only";
import { DEFAULT_GEMINI_MODEL, GeminiReasoner } from "./providers/gemini";
import { join } from "node:path";
import { FileSupportStore } from "./support/store";
import { SupportService } from "./support/service";

// Single-process local demo; the atomic file persists sessions and tickets.
const globalSupport = globalThis as typeof globalThis & { guestSupport?: SupportService };
const reasoner = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, repairModel: process.env.GEMINI_REPAIR_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL });
export const support = globalSupport.guestSupport ??= new SupportService(reasoner, Date.now, new FileSupportStore(process.env.SUPPORT_DATA_PATH || join(process.cwd(), ".data", "support.json")));

// Refresh behavior and provider prompts during dev hot reload without dropping
// guest history. Session-shape changes still require a restart.
if (process.env.NODE_ENV === "development") {
  Object.setPrototypeOf(support, SupportService.prototype);
  support.refreshReasoner(reasoner);
}
