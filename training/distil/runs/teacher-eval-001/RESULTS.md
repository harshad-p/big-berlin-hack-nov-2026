# Teacher evaluation — clean v2.1

Date: 2026-11-29, Europe/Berlin. **Upload and teacher evaluation completed successfully.** No model training was started.

| Item | Result |
|---|---|
| Uploaded dataset | `c6515dd7-a831-4cb5-90a7-9c7fd84663a6` |
| Teacher evaluation | `8075092f-cff6-4653-9762-12921c52fadd` — `JOB_SUCCESS` |
| Task | Frozen v2.1-clean, fifteen-label Wi-Fi specialist |
| Training/test rows uploaded | 254 / 61 |
| Teacher and judge | `zai.glm-5.3-low-thinking` |
| Exact label matches | **60/61 (98.36%)** |
| Urgent test cases | **4/4 correct** |
| Incorrect `fixed` predictions | **0** |
| Invalid label outputs | **0** |
| Reserved audit | 31 examples excluded from upload/evaluation |

Provider metrics `binary`, `rouge`, `llm-as-a-judge` and `llm-as-a-judge-reference-free` all report **0.9836065574**. Exact label matching was independently recomputed from prediction `content`; extra provider message metadata was not treated as a different label. All 61 prompts, reference labels and system instructions were checked against the frozen upload. No test labels or prompts were changed after seeing results.

## The one mismatch

**Test row 20**, during the question **“Is the Wi-Fi working now?”**:

> No change, the connection is failing.

- Reference: `still_broken`.
- Teacher: `no`.
- All four provider metrics score this row zero.

The reviewed task explicitly distinguishes the phrase “No change” (failure narrative → `still_broken`) from an explicit negative polarity answer such as “Nope” (→ `no`). The reference is consistent with that rule, so this remains a **teacher instruction-following error**, not a reason to relabel the test or claim 100%.

Current approved procedure behavior was checked: from this `check` state both `no` and `still_broken` produce the same handover reply. This single error therefore does not resolve the issue or start another equipment action in the current procedure. It still counts as an exact-match error and should be tracked in base/trained comparisons.

## Per-label results

`still_broken`: **3/4**. `done`: **5/5**. Each of the other thirteen labels: **4/4**. All five added conversational intents (`repeat`, `echo`, `clarify`, `acknowledge`, `goodbye`) scored **4/4**.

## Cost and provenance

Quoted evaluation cost: **$0.394827**, displayed **$0.40**. Balance displayed **$200 before and after**; an actual deducted charge is unconfirmed.

The `input/`, `contexts.json` and `manifest.json` files preserve the uploaded release snapshot. `metrics.json`, `predictions.jsonl`, `normalized-predictions.jsonl`, `label-analysis.json`, `logs.json`, `status.json` and `run.json` preserve the result and mismatch analysis. No audit examples are stored in this run's upload folder.

## Training checkpoint

The teacher evaluation is complete and establishes a **98.36% baseline on this small fixed task**. It is not student-model performance or proof of phone compatibility. The teacher and LLM judge use the same configured model; exact-match scores do not rely on that judge's opinion, while semantic scores can share model biases.

The next existing prerequisite is verifying the candidate model's native runtime and a viable Distil adapter/export path on the iPhone 12 Pro Max. The broader app's `answer`/natural-response contract also remains outside this specialist. Keep the same reviewed task, judge and test inputs for any subsequent base/trained comparison; keep the reserved audit unused until the final check. No extra generation, evaluation retry or model-training job was started automatically.
