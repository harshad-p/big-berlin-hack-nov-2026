# Distil task revision v2

Adds the requested `repeat`, `echo`, `clarify`, `acknowledge` and `goodbye` intents. The v1 starter files and sample 001 remain unchanged. This is a deliberately versioned **15-label specialist**, not a live mirror of every concurrent app experiment. The app added an `answer` intent during preparation; broad apartment question answering is outside this classifier experiment and is not covered. No model should be integrated without reconciling its task with the final app contract.

## Preparation

```sh
node --import tsx training/distil/v2/prepare.ts --check
```

- 91 authored training seeds, 61 platform test examples and 31 reserved audit examples. Each original label has six/four/two examples; `done` has an extra example in each split to distinguish trying an echoed step from successful Wi-Fi.
- Original v1 inputs are preserved separately. In v2, three ambiguous/unconfirmed-result examples previously under `unknown` were replaced with genuinely unsupported questions; the revised `clarify` examples cover those semantic cases. Do not compare future scores across the different task revisions as if the test set were identical. No model performance had been measured before this revision.
- `contexts.json` has 13 approved snapshots derived from the application procedure: ten ordinary phases and three echoed-instruction confirmation contexts. An echo confirmation keeps the underlying phase. `yes, I tried it` means `done`; `not yet` means `acknowledge`.
- Labels are pinned in `contract.ts`, avoiding silent changes to an in-flight job when another task edits the application. Context generation still checks the current procedure on `--check`; a source change may require an explicitly reviewed task revision.

## Generation changes

The teacher is now given the complete approved-context catalog. Every input must copy one complete context exactly and add only a new `guestMessage`; previous-assistant text, state, arrays, knowledge version and property facts cannot be rewritten. The task explicitly distinguishes echoes/repeats from outcomes and negative human requests from handover.

The sample target is 128, with smaller 64-row batches, two generated rows per teacher call, three train exemplars per call and temperature 0.5. A label mutator requests all fifteen labels. Counts are targets; filtering/batches may change actual yield and class balance.

`synthgen.validation_instructions` enables the platform's LLM validation pass to reject schema/context and semantic-label errors during generation. This is a probabilistic filter. The separate local `inspectRow` validator enforces exact schema, complete approved-context matching and urgent-state priority. It never silently fixes provider output. Normalized duplicate utterances against seeds/platform tests and other generated rows are also excluded from candidate output.

The platform behavior is documented in [synthetic data generation](https://www.distillabs.ai/docs/build/synthetic-data/) and [configuration](https://www.distillabs.ai/docs/reference/config/), checked on 2026-11-29. `output_is_json` remains off: the **input** is JSON, but the assistant **output** is a plain intent label.

## Sample 002

Frozen upload inputs and context/manifest snapshots are in `../runs/sample-002/`. The audit file remains here in `evaluation/` and was not uploaded. The raw download, local filter results and readable review are kept with the run.

```sh
node --import tsx training/distil/v2/review.ts training/distil/runs/sample-002
```

The reviewer creates `generated-only.jsonl`, `accepted-candidates.jsonl` and `structural-review.json`. Accepted means only that structural/context/duplicate checks passed. It does **not** establish correct labels, model accuracy, safety or native iPhone readiness. Review semantic labels before another generation or training run; an LLM validator is not an independent ground-truth reviewer.
