import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { apartment } from "../../src/lib/support/apartment";
import { advance, initialReply, initialState, replyFor } from "../../src/lib/support/procedure";
import { intents, type Phase } from "../../src/lib/support/types";
import { floodingPack } from "./flood-guide";

const here = new URL("./", import.meta.url);
const catalog = JSON.parse(await readFile(new URL("../../training/distil/datasets/v2.2-targeted/contexts.json", here), "utf8"));
const job = JSON.parse(await readFile(new URL("../../training/distil/datasets/v2.2-targeted/input/job_description.json", here), "utf8"));
const hash = async (path: URL) => {
  const digest = createHash("sha256"); let bytes = 0;
  for await (const chunk of createReadStream(path)) { digest.update(chunk); bytes += chunk.length; }
  return { bytes, sha256: digest.digest("hex") };
};
const base = await hash(new URL("../InferenceProbe/Artifacts/Probe.gguf", here));
const adapter = await hash(new URL("../InferenceProbe/Artifacts/Student002/adapter.gguf", here));
assert.equal(base.sha256, "9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031");
const provenance = JSON.parse(await readFile(new URL("../../training/distil/runs/student-002/local-provenance.json", here), "utf8"));
assert.equal(adapter.sha256, provenance.retrainedConvertedAdapterSha256);
const phases: Phase[] = ["start", "network", "connect", "power", "switch", "wifi_toggle", "check", "handover", "urgent", "resolved"];
const replies: Record<string, unknown> = { start: initialReply };
const transitions: Record<string, Record<string, string>> = {};
for (const phase of phases) {
  const state = { ...initialState(), phase };
  transitions[phase] = {};
  for (const intent of intents.filter((item) => item !== "answer")) {
    const reply = replyFor(state, intent);
    const after = advance(state, { intent, reply });
    transitions[phase][intent] = after.phase;
    if (reply.stepId) replies[reply.stepId] = reply;
    if (reply.kind === "urgent") replies.urgent = reply;
    if (reply.kind === "handover") replies.handover = reply;
    if (reply.kind === "resolved") replies.resolved = reply;
  }
}
assert(Object.keys(replies).length === 10);
const pack = {
  schema: 1, knowledgeVersion: apartment.knowledgeVersion, apartmentName: apartment.name,
  network: apartment.wifi.network, password: apartment.wifi.password,
  stay: { reference: apartment.stay.reference, location: apartment.location, arrival: apartment.stay.arrival, departure: apartment.stay.departure },
  sources: apartment.sources, replies, transitions,
  taskDescription: job.task_description, modelId: "8f425d8c-2beb-4658-bc4b-8acec30c3e6b",
  assets: { base: { fileName: "Probe.gguf", ...base }, adapter: { fileName: "TrainedAdapter.gguf", ...adapter } },
  approvedContexts: catalog,
};
await writeFile(new URL("WifiPack.json", here), JSON.stringify(pack, null, 2) + "\n");
const selected = process.argv.includes("--wifi") ? pack : floodingPack(pack);
await writeFile(new URL("OfflinePack.json", here), JSON.stringify(selected, null, 2) + "\n");
console.log(JSON.stringify({ knowledgeVersion: selected.knowledgeVersion, modelId: selected.modelId, assets: selected.assets }, null, 2));
