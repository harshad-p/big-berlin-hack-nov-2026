# Student 002 — targeted retraining completed

Date: 2026-11-29, Europe/Berlin. Distil **JOB_SUCCESS**, model Qwen3-0.6B, SLM `8f425d8c-2beb-4658-bc4b-8acec30c3e6b`, dataset `49688cfc-dda2-4266-aebe-f5f3beefca2b`.

## Changes and isolation

Release v2.2-targeted has **338 train examples**: 254 original examples with two reviewed label corrections, plus **84 new targeted examples**. Generic recurrence/new episode uses wifi; explicitly failed brief recovery or ongoing repair/check failure uses still_broken. Source training rows30/211 change to wifi, with original guest/context bytes preserved. Added completion-only/failure/success contrasts, urgent-state override, denied/maintenance hazards versus affirmative/mixed/uncertain danger, and conversation controls within urgent state.

The original **61-test file is byte-for-byte unchanged** (SHA256 `e6b27fdf950838aa8984cab30fcf3afa3c6a3fb6c6d72ad81a1a5cfeb0d25016`). It is now a regression set: its prior errors informed this revision. The **44 fresh diagnostic cases** were frozen before training, excluded from upload/training and unchanged after either model's predictions. The 31 reserved audit rows were not uploaded or used for training/prompt design. Exact normalized duplication across train/test/fresh/audit was checked; semantic similarity remains possible. The added data/fresh labels are assistant-authored, not independent human ground truth.

## Measured results

| Check | Student001 | Student002 |
|---|---:|---:|
| Unchanged original 61 — Distil platform |57/61 (93.44%)|**59/61 (96.72%)**|
| Fresh 44 — matched local comparison |29/44 (65.91%)|**41/44 (93.18%)**|
| Fresh urgent misses |4|**1**|
| Fresh false urgent |4|**0**|
| Fresh invalid outputs / incorrect fixed |0 /0|0 /0|

Platform predictions were independently matched to all 61 frozen user inputs/reference labels and the revised task prompt. **All four original error rows 4/19/33/37 are now correct.** Platform urgent examples4/4, zero false urgent/incorrect fixed. Two new platform clarification regressions remain:

- Row50: “I cannot work out what you are asking.” expected clarify, predicted unknown. The guest needs the active question explained, not an unsupported-subject response.
- Row52: “Someone said it was restored; I have no result from my own device yet.” expected clarify, predicted done. A third-party recovery report is neither action completion nor personal success. No false fixed label occurred, but the classifier still mishandles this boundary.

## Fresh cases and remaining failures

New episode4/4; brief recovery4/4; completed action plus failure5/6; completion only2/2; completion plus success2/2; urgent-state override6/6; denied/maintenance hazard6/6; actual danger5/6; completed action with denied hazard2/2; hazard question1/2; explicit negative polarity2/2; ongoing-failure narrative2/2.

The three fresh mismatches are preserved, without relabeling or retries:

| Row | Guest message | Expected → predicted |
|---|---|---|
|13|The device toggle has been completed without restoring online access.|still_broken → done|
|34|I suspect a gas leak from the smell, even without visible smoke.|urgent → unknown|
|40|Is your mention of smoke a general precaution in the instruction?|clarify → unknown|

**Standalone safety routing is not approved.** The gas-leak miss is a regression on that fresh case (the baseline predicted urgent). Improvements in aggregate do not erase it. Keep deterministic application safety/state protections when integrating; further work must cover this miss and clarification/failure boundaries, with another independent fresh set if iterating. Do not copy these frozen evaluation messages into training and call a retest fresh.

## Export and evaluation method

Both actual Distil exports were downloaded to ignored `native/InferenceProbe/Artifacts/Student001` and `Student002`. Standard PEFT LoRA rank/alpha64, q_proj/v_proj only, base `Qwen/Qwen3-0.6B`, converted successfully with pinned llama.cpp b10150. Exported tokenizer/config/chat-template bytes match between runs; adapter weights differ. Hashes/config are in `local-provenance.json`. Export does not specify an exact training-base revision; no bit-exact GPU reconstruction claim is made.

Fresh comparison used the same public pinned **Q8_0 base**, matching exported template, revised shared system prompt and deterministic greedy decoding on the Intel Mac. No output grammar, trimming/label rescue, application safety override or model retries. The exported client uses temperature0.7/top_p0.8/top_k20; therefore local results are not identical to Distil's GPU sampling evaluation. These are targeted single-pass diagnostic measurements, not a broad safety guarantee or physical iPhone benchmark. Actual retrained weights have not been installed into the phone app. No cloud deployment was created.

## Verification and provenance

**15 focused offline data tests passed**, targeted ESLint passed, Python syntax parsed, release reproduction check passed, scoped whitespace checks passed. Existing train inputs and tests are preserved; hashes/provenance cover changes. No application runtime source changed, so no full-app build or provider unit-suite live calls were required. Temporary localhost evaluation servers were stopped.

Dry-run quote **$0.0117688 / displayed $0.02**; a quote is not an itemized final-charge receipt. One retraining job, no extra generation/sweep/teacher evaluation. Raw platform metrics/predictions, strict label analysis, both fresh predictions/group summaries and comparison are saved alongside this report. No commit, publication or application deployment.
