import { randomUUID } from "node:crypto";
import { GeminiReasoner } from "../src/lib/providers/gemini";
import { SupportService } from "../src/lib/support/service";
if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
  console.error("Not run: set GEMINI_API_KEY and GEMINI_MODEL in .env.local."); process.exitCode = 1;
} else {
  try {
    const service = new SupportService(new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL }));
    const { id } = service.open();
    const view = await service.send(id, { requestId: randomUUID(), revision: 0, message: "I can’t get online with the apartment Wi-Fi." });
    if (view.reply.stepId !== "network") throw new Error("Unexpected action");
    console.log(`PASS: real Gemini authored and reviewed the grounded reply: ${view.reply.message}`);
  } catch { console.error("FAIL: natural Gemini reply did not pass authoring/review. Check credentials, model access and connectivity."); process.exitCode = 1; }
}
