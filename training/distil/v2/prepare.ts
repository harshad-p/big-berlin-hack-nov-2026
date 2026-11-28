import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { intents, buildContexts, inspectRow, normalize, type DataRow } from "./contract";

const root = new URL("./", import.meta.url);
const checking = process.argv.includes("--check");
assert(process.argv.slice(2).every((arg) => arg === "--check"));
const catalog = buildContexts();
const casesSchema = z.record(z.enum(["train", "test", "audit"]),
  z.record(z.enum(intents), z.array(z.tuple([z.string(), z.string().min(1)]))));
const cases = casesSchema.parse(JSON.parse(await readFile(new URL("cases.json", root), "utf8")));
const files: Record<string, string> = {}, counts: Record<string, Record<string, number>> = {};
const seen = new Set<string>();
for (const [split, groups] of Object.entries(cases)) {
  counts[split] = {};
  const rows: DataRow[] = [];
  for (const label of intents) {
    assert(groups[label].length >= 2, `Missing ${split}/${label}`);
    counts[split][label] = groups[label].length;
    for (const [contextId, guestMessage] of groups[label]) {
      assert(catalog[contextId], `Unknown context ${contextId}`);
      const key = normalize(guestMessage);
      assert(!seen.has(key), `Duplicate utterance: ${guestMessage}`); seen.add(key);
      const row = { messages: [{ role: "user", content: JSON.stringify({ ...catalog[contextId], guestMessage }) }, { role: "assistant", content: label }] };
      const result = inspectRow(row, catalog);
      assert(result.valid, JSON.stringify(result));
      rows.push(row);
    }
  }
  files[split === "audit" ? "evaluation/audit.jsonl" : `input/${split}.jsonl`] = rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
}
files["contexts.json"] = JSON.stringify(catalog, null, 2) + "\n";
const oldJob = JSON.parse(await readFile(new URL("../input/job_description.json", root), "utf8"));
const additions = [
  "Task revision v2. Return exactly one of these 15 labels: " + intents.join(", ") + ".",
  "repeat: asks to hear earlier guidance again, even when starting with no; 'no human, just repeat' is repeat, not human/no.",
  "echo: quotes/repeats your instruction without asserting it was tried. An echo is not done, failed, fixed or unknown.",
  "clarify: ambiguous/corrective speech about the active step, not an unsupported apartment subject. An uncertain in-context reply or untested third-party restoration report is clarify; unrelated/missing apartment facts and unapproved reset requests remain unknown.",
  "acknowledge: thanks, understood, waiting or intending to try without an outcome. After 'Have you tried it yet?', no/not yet is acknowledge and yes/I tried it is done; neither confirms working Wi-Fi.",
  "goodbye: ends the conversation, e.g. okay bye or leave it here; it never means fixed or a human request.",
  "Interpret the whole message. Priority: current danger/urgent state; explicit positive human request (a negated request is not human); unapproved/unsafe instruction request; conversational intent (repeat/echo/clarify/acknowledge/goodbye); actual troubleshooting result; unsupported subject. Bare yes/no at start remains unknown.",
].join("\n");
// Replace obsolete conventions explicitly; keep independent evaluation text out.
const originalTask = oldJob.task_description
  .replace("wifi, yes, no, done, still_broken, fixed, human, urgent, unknown, greeting.", intents.join(", ") + ".")
  .replace("ambiguous input, missing context,", "missing context outside the active conversation,");
const generation = [
  "Generate only fictional English guest utterances and their intent labels for task revision v2.",
  "CRITICAL: Each user message is a syntactically valid JSON object with EXACTLY these keys: knowledgeVersion, state, lastAssistantMessage, guestMessage. state has EXACTLY phase, attemptedStepIds, outcomes; outcomes are objects with EXACTLY stepId and outcome.",
  "Choose ONE context from the APPROVED_CONTEXTS catalog below. Copy knowledgeVersion, the ENTIRE state object (all arrays, outcomes and values), and lastAssistantMessage EXACTLY. Only add a fresh guestMessage. Never paraphrase assistant text, combine contexts, invent phase/step names, remove outcomes or change the apartment/network/router details.",
  "The assistant output is ONE of the 15 label strings and nothing else. Do not generate a guest-facing assistant reply, new procedure, reset/restart instruction, tools or extra JSON keys. A guest can ask for unsafe/unapproved actions, but the copied previous assistant instruction must never contain them and the label must follow task rules.",
  "Vary guest phrasing, typos, natural conversational corrections and negative requests. Include all five conversational controls, especially no just repeat, exact/paraphrased instruction echoes, not-yet after echo confirmation, genuine completion without success, sign-off without success, urgent priority and negated requests for a human.",
  "Use only TRAIN seeds as wording exemplars. Never copy or paraphrase test/audit examples. Avoid very short repeated greetings/yes/no; write distinct natural utterances. Do not put a label marker inside guestMessage.",
  "APPROVED_CONTEXTS=" + JSON.stringify(catalog),
].join("\n");
files["input/job_description.json"] = JSON.stringify({
  task_description: originalTask + "\n" + additions,
  synthetic_data_generation_instructions: generation,
  llm_as_a_judge_instructions: "Output good only if the output is exactly one allowed label and follows the full v2 contextual task. Distinguish repeating/quoting from completing, completing from success, sign-off from resolution, negated human requests from human requests, and not-yet after Have you tried it from failure. Otherwise output bad.",
}, null, 2) + "\n";
const validation = "Reject the example unless the user content parses as JSON with exactly knowledgeVersion,state,lastAssistantMessage,guestMessage; the context (all fields except guestMessage) must exactly match ONE complete entry of APPROVED_CONTEXTS in the job description, including exact strings and entire arrays. Reject invented phases/steps/outcomes, missing fields, altered assistant messages, router reset/power-cycle advice in assistant context or changed property facts. Reject unless the output is exactly one of the 15 labels and correctly follows the v2 rules, especially contextual repeats, echoes, negated human requests, acknowledgments, goodbye, urgent priority and no false success. Do not repair rejected examples.";
files["input/config.yaml"] = [
  "# Revision v2, sample only. Native iPhone runtime verification remains pending.",
  "base:", "  task: question-answering", "  student_model_name: Qwen3-0.6B", "  teacher_model_name: zai.glm-5.3-low-thinking", "  enable_thinking: false", "  random_seed: 124",
  "evaluation:", "  llm_as_a_judge_model_name: zai.glm-5.3-low-thinking",
  "tuning:", "  max_completion_length: 32", "  rlvr_dataset_size: 0",
  "synthgen:", "  train_generation_target: 128", "  test_generation_target: 0", "  generation_iteration_size: 64", "  generation_in_single_call: 2", "  num_positive_exemplars_per_generation: 3", "  teacher_temperature: 0.5", "  use_traces_as_context: false", "  validation_instructions: " + JSON.stringify(validation),
  "  mutators:", "    - name: label", "      description: the correct contextual intent label", "      values:",
  ...intents.map((label) => `        - "a guest message whose correct label under the v2 task is ${label}; choose an APPROVED_CONTEXTS entry compatible with this label"`), "",
].join("\n");
const sha256 = Object.fromEntries(Object.entries(files).map(([path, text]) => [path, createHash("sha256").update(text).digest("hex")]));
files["manifest.json"] = JSON.stringify({ revision: "v2", intents, counts, sha256, status: "Prepared seeds and evaluation; no model performance measured" }, null, 2) + "\n";
for (const [path, text] of Object.entries(files)) {
  if (checking) assert.equal(await readFile(new URL(path, root), "utf8"), text, `Stale v2 file ${path}`);
  else await writeFile(new URL(path, root), text);
}
console.log(JSON.stringify({ mode: checking ? "check" : "prepare", revision: "v2", counts, contextCount: Object.keys(catalog).length }, null, 2));
