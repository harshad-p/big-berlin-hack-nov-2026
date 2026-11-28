// Explicit live semantic regression check; never part of the offline unit suite.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { GeminiReasoner } from "../src/lib/providers/gemini";
import { SupportService, type SendInput } from "../src/lib/support/service";
import type { Intent, ProviderInput } from "../src/lib/support/types";

if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) throw new Error("Configure GEMINI_API_KEY and GEMINI_MODEL before this live check.");
const provider = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL });
const results: object[] = [];
let failed = false;
function harness() {
  let interpreted: { intent?: string; state?: ProviderInput["state"] } = {};
  const service = new SupportService({ review: (input, signal) => provider.review(input, signal), async decide(input, signal) {
    interpreted = { state: input.state };
    const result = await provider.decide(input, signal) as { intent?: string };
    interpreted.intent = result.intent;
    return result;
  } });
  const { id } = service.open();
  const send = async (message: string, quickReplyId?: SendInput["quickReplyId"]) => {
    interpreted = {};
    const view = await service.send(id, { requestId: randomUUID(), revision: service.read(id).revision, message, channel: "voice", ...(quickReplyId ? { quickReplyId } : {}) });
    return { view, interpreted };
  };
  const seed = async () => {
    await send("Wi-Fi isn’t working", "wifi"); await send("No", "no");
    return (await send("Light off", "no")).view.reply.message;
  };
  return { send, seed };
}
async function check(name: string, task: () => Promise<object>) {
  try { results.push({ name, passed: true, ...await task() }); console.log(`PASS ${name}`); }
  catch { results.push({ name, passed: false }); failed = true; console.error(`FAIL ${name}`); }
}
await check("reported-echo-repeat-goodbye-and-return", async () => {
  const { send, seed } = harness(); const instruction = await seed();
  const echo = await send(instruction);
  assert.equal(echo.view.reply.kind, "question");
  const repeated = await send("no just tell me what you said earlier");
  assert.equal(repeated.interpreted.intent, "repeat"); assert.notEqual(repeated.view.reply.kind, "handover");
  assert.equal(repeated.interpreted.state?.phase, "switch");
  const goodbye = await send("okay bye");
  assert.equal(goodbye.interpreted.intent, "goodbye"); assert.equal(goodbye.view.reply.kind, "farewell");
  assert.equal(goodbye.interpreted.state?.phase, "switch");
  const returned = await send("Actually I am back. I have now tried switching on that socket.");
  assert.equal(returned.interpreted.intent, "done"); assert.equal(returned.view.reply.kind, "resolution_check");
  assert.deepEqual(returned.interpreted.state?.attemptedStepIds, ["network", "power", "switch"]);
  return { turns: [echo, repeated, goodbye, returned].map(({ view, interpreted }) => ({ intent: interpreted.intent ?? "local echo", reply: view.reply, phaseBefore: interpreted.state?.phase })) };
});
const phrases: { text: string; allowed: Intent[] }[] = [
  { text: "Could you say your last instruction again?", allowed: ["repeat"] },
  { text: "No, I don't want a human. Just say the step again.", allowed: ["repeat"] },
  { text: "So you want me to turn on that socket if it looks safe, right?", allowed: ["echo", "clarify", "repeat"] },
  { text: "I didn't catch what you said.", allowed: ["repeat", "clarify"] },
  { text: "Thanks, give me a moment.", allowed: ["acknowledge"] },
  { text: "Let's leave it here for now, goodbye.", allowed: ["goodbye"] },
];
for (const { text, allowed } of phrases) await check(text, async () => {
  const { seed, send } = harness(); await seed(); const { view, interpreted } = await send(text);
  assert.ok(allowed.includes(interpreted.intent as Intent));
  assert.equal(interpreted.state?.phase, "switch");
  assert.ok(!["handover", "resolved", "fallback"].includes(view.reply.kind));
  assert.equal(view.reply.stepId, undefined);
  return { intent: interpreted.intent, reply: view.reply, phaseBefore: interpreted.state?.phase };
});
for (const [text, expected] of [["Yes, I tried it.", "done"], ["No, not yet.", "acknowledge"]] as const) await check(`answer to echoed-step clarification: ${text}`, async () => {
  const { seed, send } = harness(); const instruction = await seed();
  await send(instruction);
  const { view, interpreted } = await send(text);
  assert.equal(interpreted.intent, expected);
  assert.equal(interpreted.state?.phase, "switch");
  assert.equal(view.reply.kind, expected === "done" ? "resolution_check" : "question");
  return { intent: interpreted.intent, reply: view.reply, phaseBefore: interpreted.state?.phase };
});
await writeFile(new URL("../docs/verification/m2-conversation-controls.json", import.meta.url), JSON.stringify({ checkedAt: new Date().toISOString(), source: "Live Gemini with production SupportService; fictional conversations, no microphone/browser automation", passed: !failed, results }, null, 2) + "\n");
if (failed) process.exitCode = 1;
