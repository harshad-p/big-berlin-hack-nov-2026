# Hot-water scenario — first task-specific training

User requested: first arrival, no hot water, no cellular data, apartment Wi-Fi unavailable; identify Bath 1/Bath 2/Kitchen, use the known Kitchen/Bath 2 hot-water connection, inspect relevant heater and labelled breaker observations, and verify hot water and Wi-Fi separately after any reported restoration.

This is a **new supervised training task**, not another prompt-only reuse of the Wi-Fi-trained model. Qwen3-0.6B will be trained from the selected base on this release, with standard rank/alpha64 LoRA and no thinking/RLVR. The native runtime/base export route was already physically verified; new weights still require conversion/inference verification.

## Scope and equipment facts

The user supplied the three outlet names and the shared Kitchen/Bath 2 connection. Heater model, heater-to-room equipment mapping, breaker type/label/operation and any shared heater/router electrical circuit were not supplied. Those remain explicitly unknown. The task extracts observations only: it does not generate reset/replacement/rewiring instructions, locations, waiting times or causal promises. The user was told actual reset instructions need verified equipment guidance. No physical reset procedure is silently invented as part of this training.

Expected application sequence: identify affected outlet → ask about its related outlet using the supplied connection → interpret heater indication → interpret clearly labelled breaker status without touching/removing covers → use only separately approved equipment guidance, or stop for support → verify hot water at the affected outlet → independently verify apartment Wi-Fi. Electricity restored, a lit router or shared plumbing never proves either guest service is working.

## Data

- 616 authored training rows, including natural room aliases, corrections, vague/short contextual answers, multi-room results, on/off/tripped/unclear equipment observations, denied/mixed/affirmative hazards, urgent-state persistence, non-action completion, third-party reports, and independent/partial recovery.
- 40 platform test rows and40 separately frozen fresh cases. Neither is used for training or generation.
- All previous Wi-Fi/flooding training releases, original61-test bytes and reserved audit rows remain unchanged.
- Full input+context pairs are disjoint across all splits. Common short polarity/control messages intentionally recur in different contexts to teach binding. Fresh narrative wording is authored separately. These are assistant-authored labels, not independent human ground truth or comprehensive real-property validation.

## Contract

The model emits an eight-field observation patch: intent, location, bath_1, bath_2, kitchen, heater, breaker, wifi. `unknown` means not established in the latest message; the application must preserve earlier known values rather than erase them. Multiple services can be captured from a single utterance. The application chooses one approved next question/action and controls ticket state; the model never performs electrical operations or invents instructions.

Water/Wi-Fi observations: working/not_working/unknown; heater: on/off/unknown; breaker: on/off/tripped/unknown. Location: bath_1/bath_2/kitchen/shared_pair/all/unknown. All fields are required, with no extra fields. Semantic evaluation parses strict JSON and compares fields; whitespace/key order alone are not errors. Invalid JSON is scored invalid, not repaired.

Reproduce `python3 training/distil/hot-water/prepare.py`; verify frozen artifacts with `--check`. Focused tests: `npx vitest run tests/distil-hot-water.test.ts`. Uploaded input is only input/. Fresh cases, context/provenance and source files stay out of the upload. Test-set checkpoint selection and extra synthesis are disabled.

Training/evaluation run records: ../runs/hot-water-001/. Current phone app is not hot-water-enabled merely because this dataset exists; integration follows actual model evaluation.
