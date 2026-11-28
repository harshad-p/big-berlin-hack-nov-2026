import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { apartment } from "../../src/lib/support/apartment";
import { advance, initialReply, initialState, replyFor, validateDecision } from "../../src/lib/support/procedure";
import { intents, type Intent, type Phase } from "../../src/lib/support/types";

const root = new URL("./", import.meta.url);
const paths: Record<Phase, Intent[]> = {
  start: [], network: ["wifi"], connect: ["wifi", "yes"], power: ["wifi", "no"],
  switch: ["wifi", "no", "no"], wifi_toggle: ["wifi", "no", "yes"],
  check: ["wifi", "no", "yes", "done"], handover: ["human"], urgent: ["urgent"],
  resolved: ["wifi", "yes", "fixed"],
};
const phaseSchema = z.enum(Object.keys(paths) as [Phase, ...Phase[]]);
const groupSchema = z.record(z.enum(intents), z.array(z.tuple([phaseSchema, z.string().trim().min(1)])));
const casesSchema = z.strictObject({ train: groupSchema, test: groupSchema, audit: groupSchema });
const cases = casesSchema.parse(JSON.parse(await readFile(new URL("cases.json", root), "utf8")));
const checking = process.argv.includes("--check");
assert(process.argv.slice(2).every((arg) => arg === "--check"), "Only --check is supported");
const seen = new Map<string, string>();
const counts: Record<string, Record<string, number>> = {};
const hashes: Record<string, string> = {};
for (const [split, groups] of Object.entries(cases)) {
  counts[split] = {};
  const rows = [];
  for (const intent of intents) {
    const examples = groups[intent];
    assert(examples.length >= 2, `${split}: missing coverage for ${intent}`);
    counts[split][intent] = examples.length;
    for (const [phase, message] of examples) {
      // Forbid even a shared utterance between splits, regardless of context/label.
      const key = message.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      assert(!seen.has(key), `Duplicate utterance in ${split} and ${seen.get(key)}: ${message}`);
      seen.set(key, split);
      let state = initialState();
      let reply = initialReply;
      for (const priorIntent of paths[phase]) {
        reply = replyFor(state, priorIntent);
        state = advance(state, { intent: priorIntent, reply });
      }
      assert.equal(state.phase, phase);
      assert.equal(new Set(state.attemptedStepIds).size, state.attemptedStepIds.length);
      const decision = { intent, reply: replyFor(state, intent) };
      assert(validateDecision(decision, state), `${split}: invalid approved decision`);
      if (phase === "urgent") assert.equal(intent, "urgent", "Urgent context must remain urgent");
      if (intent === "done") {
        assert(["connect", "switch", "wifi_toggle"].includes(phase), "done requires an active action");
        assert.notEqual(decision.reply.kind, "resolved", "Completion must not imply resolution");
      }
      rows.push({ messages: [
        { role: "user", content: JSON.stringify({
          knowledgeVersion: apartment.knowledgeVersion,
          state, lastAssistantMessage: reply.message, guestMessage: message,
        }) },
        { role: "assistant", content: intent },
      ] });
    }
  }
  const content = rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
  // The private audit split is deliberately outside the upload directory.
  const destination = new URL(split === "audit" ? "evaluation/audit.jsonl" : `input/${split}.jsonl`, root);
  if (checking) assert.equal(await readFile(destination, "utf8"), content, `Stale ${split}; regenerate after review`);
  else {
    await mkdir(new URL("./", destination), { recursive: true });
    await writeFile(destination, content);
  }
  hashes[split] = createHash("sha256").update(content).digest("hex");
}
const report = { knowledgeVersion: apartment.knowledgeVersion, counts, sha256: hashes,
  status: "Data structure checked; labels authored for review; no model evaluated or trained" };
const reportContent = JSON.stringify(report, null, 2) + "\n";
if (checking) assert.equal(await readFile(new URL("manifest.json", root), "utf8"), reportContent);
else await writeFile(new URL("manifest.json", root), reportContent);
console.log(JSON.stringify({ mode: checking ? "check" : "prepare", ...report }, null, 2));
console.log(`Upload directory: ${fileURLToPath(new URL("input/", root))}`);
