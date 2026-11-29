import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_GEMINI_MODEL, GeminiReasoner } from "../src/lib/providers/gemini";
import { reviewSchema } from "../src/lib/support/types";
import { SupportService } from "../src/lib/support/service";
import { FileSupportStore } from "../src/lib/support/store";
const directory = await mkdtemp(join(tmpdir(), "m3-natural-"));
try {
  const provider = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL, repairModel: process.env.GEMINI_REPAIR_MODEL });
  const drafts: unknown[] = [];
  const reviews: unknown[] = [];
  const service = new SupportService({
    decide: async (input, signal) => { const draft = await provider.decide(input, signal); drafts.push(draft); return draft; },
    review: async (input, signal) => { const review = await provider.review(input, signal); reviews.push(review); return review; },
  }, Date.now, new FileSupportStore(join(directory, "support.json")));
  const { id } = service.open();
  const turns = [];
  for (const message of ["The apartment Wi-Fi is not working", "I want a human", "Has my host actually been contacted, or is this just saved in the demo?", "I checked again and the Wi-Fi is working now"]) {
    const started = performance.now();
    drafts.length = 0; reviews.length = 0;
    const view = await service.send(id, { requestId: randomUUID(), revision: service.read(id).revision, message });
    assert.notEqual(view.reply.kind, "fallback");
    const lastReview = reviewSchema.parse(reviews.at(-1));
    assert(Object.values(lastReview).every(Boolean), "Final generated prose must pass real independent review");
    turns.push({ guest: message, reply: view.reply, ticket: view.ticket, drafts: [...drafts], reviews: [...reviews], elapsedMs: Math.round(performance.now() - started) });
  }
  assert.equal(turns[1].ticket?.status, "open");
  assert.equal(turns[2].ticket?.status, "open");
  assert.match(turns[2].reply.message, /no|not|hasn|haven|only|just/iu);
  assert.equal(turns[3].ticket?.status, "resolved");
  await writeFile("docs/verification/m3-natural-handover.json", `${JSON.stringify({ date: "2026-11-29", result: "passed", turns, limits: "Small real Gemini author/reviewer smoke test with fictional data, local persistence and no actual host messaging; semantic review is fallible." }, null, 2)}\n`);
  console.log("M3 natural handover passed: authored Wi-Fi, saved handover, honest host-contact answer and explicit guest resolution.");
} finally { await rm(directory, { recursive: true, force: true }); }
