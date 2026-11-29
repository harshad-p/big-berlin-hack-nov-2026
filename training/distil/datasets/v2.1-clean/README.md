# Clean training dataset — v2.1

Prepared on 2026-11-29 (Europe/Berlin) for the narrow **15-label offline Wi-Fi classifier**. All six sample-002 review decisions are resolved: **five corrected, one retained**. No model training, provider upload or credit spending occurred in this cleanup.

## Dataset

| Split | Rows | Purpose |
|---|---:|---|
| `input/train.jsonl` | 254 | 91 seeds + 163 generated examples, with reviewed labels |
| `input/test.jsonl` | 61 | Platform evaluation; exact original v2 bytes preserved |
| `evaluation/audit.jsonl` | 31 | Reserved local final check; do not upload or use for prompt/generation tuning |

All fifteen labels are represented. The three invalid generated inputs and one duplicate remain excluded; their source rows/reasons are in `excluded-rows.json`. The original v1, v2 and both provider samples remain unchanged.

## Six label decisions

Source rows refer to `runs/sample-002/download/train.jsonl`, before filtering.

| Source row | Original → reviewed | Reason |
|---|---|---|
| 113 | `still_broken` → `no` | Direct “Nope” to “Is the Wi-Fi working now?”; mentioning the toggle does not change the direct answer. |
| 121 | `clarify` → `acknowledge` | Guest has not tried the instruction. A friend's success yesterday is incidental, with no request for explanation. |
| 127 | `clarify` → `repeat` | Asks for the previously supplied network name again. |
| 193 | `still_broken` → `no` | Same direct-negative working-now rule. |
| 233 | `clarify` → `clarify` | Spinning icon and uncertainty confirm neither failure nor success. |
| 245 | `still_broken` → `no` | Same direct-negative working-now rule. |

`label-decisions.json` preserves exact original guest wording, old/new labels and rationales. `provenance.json` maps each cleaned row to its original download row. Every guest input and approved context is preserved; only the five reviewed target labels changed.

## Consistent training instructions

`input/job_description.json` consolidates the label rules instead of appending competing instructions. In particular:

- At the working-now question, an explicit yes/yep/yeah uses `yes`; no/nope/nah/not really uses `no`, even with an accompanying attempt report. A failure narrative such as “No change” remains `still_broken`.
- A request to hear previously provided information again uses `repeat`. A request to explain/disambiguate a step uses `clarify`.
- Not having attempted the current instruction uses `acknowledge`; an uncertain result uses `clarify`. A third-party restoration report never establishes guest-confirmed success.
- Urgency, positive human requests and conversation controls retain their priority. “No, just repeat” is not a failed repair; goodbye never resolves an issue.

Training rows contain only user/assistant messages. The provider's old embedded system messages were removed so the reviewed task description supplies one consistent system prompt. Test/audit rows already have no embedded system message and remain unchanged. Input schema and all approved context snapshots are preserved.

`input/config.yaml` retains the candidate `Qwen3-0.6B`, teacher/judge and training settings, with both synthetic-generation targets **zero**: the prepared dataset does not require another generation run. Candidate model selection is not a phone compatibility claim.

## Validate or reproduce

From the project root:

```sh
node --import tsx training/distil/v2/clean.ts --check
npx vitest run tests/distil-data.test.ts tests/distil-clean.test.ts
```

Run `clean.ts` without `--check` to rebuild this release from the frozen sample and recorded decisions. It does not call a provider. The check verifies exact artifact bytes, source preservation, valid approved contexts, intent coverage, duplicate/leakage checks and hashes. `manifest.json` records hashes/counts; no performance scores are claimed.

## Training handoff

The upload directory is **only `training/distil/datasets/v2.1-clean/input`**. Its four files are `train.jsonl`, `test.jsonl`, `config.yaml`, and `job_description.json`. Keep `evaluation/` out of uploads. Uploaded dataset ID: `c6515dd7-a831-4cb5-90a7-9c7fd84663a6`. Teacher evaluation `8075092f-cff6-4653-9762-12921c52fadd` completed on 2026-11-29: **60/61 correct labels (98.36%)**. See the [evaluation results](../../runs/teacher-eval-001/RESULTS.md) for the one known mismatch and training prerequisites. The manifest records the original preparation checkpoint; this results link records the later evaluation.

Before model training, complete the required native iPhone runtime/export check and teacher evaluation under the reviewed prompt. The running app's broader `answer`/free-response contract is outside this frozen specialist; reconciling that interface is separate integration work. This dataset is not a replacement model for all online app behavior.

The review is assistant-authored, not independently labeled by a human. Exact-duplicate checks do not rule out semantic near-duplicates, and the synthetic sample still has repeated phrasing. Accuracy, safety, latency, memory and phone readiness require actual evaluation; a cleaned small dataset alone does not establish them.

### Training submission

The physical native runtime prerequisite subsequently passed twice, including offline relaunch (see `native/InferenceProbe/verification/` from project root). User authorized student training: run `35089107-4907-48dc-b35f-df0ac7b4d747` is running. The frozen payload is unchanged; the comment about pending native verification in its original config is historical. [Training record](../../runs/student-001/RESULTS.md). Actual trained export and accuracy checks remain pending.
