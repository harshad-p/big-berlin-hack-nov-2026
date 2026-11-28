import { GeminiReasoner } from "../src/lib/providers/gemini";
import { choicesFor, initialState, validateDecision } from "../src/lib/support/procedure";

const provider = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL });
if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
  console.error("Not run: set GEMINI_API_KEY and GEMINI_MODEL in .env.local.");
  process.exitCode = 1;
} else {
  try {
    const state = initialState();
    const decision = validateDecision(await provider.decide({ message: "I can’t get online with the apartment Wi-Fi.", state, history: [], choices: choicesFor(state) }), state);
    if (!decision || decision.intent !== "wifi" || decision.reply.stepId !== "network") throw new Error("Unexpected decision");
    console.log("PASS: real Gemini selected the grounded Wi-Fi procedure.");
  } catch {
    console.error("FAIL: Gemini smoke test did not return a valid grounded Wi-Fi decision. Check model access, credentials and network.");
    process.exitCode = 1;
  }
}
