# Hot-water action policy + natural replies

User requested a corrected **Qwen3-0.6B** task that chooses troubleshooting steps and generates natural replies so a guest can reach a solution. This replaces the observation-only and preselected-question authoring contracts for the new candidate; prior releases remain unchanged.

## What the model decides

Input: the saved fictional apartment guide, constant action catalog, observed facts, explicit confirmations, attempt/outcome history, last assistant message and latest guest message. No preselected next action/question is supplied. Output: `nextAction`, exact guest-quote `evidence`, supporting `guideIds` and a natural short `reply`.

Resolution path: identify room → compare Kitchen/Bath2 → safe visibility → heater → relevant breaker → exact equipment match → current reset safety confirmation → one documented external-handle reset → verify breaker held ON → heater power → BOTH affected hot-water outlets → independent apartment Wi-Fi webpage test. Partial or failed results remain unresolved. Model must handle interrupted/repeated steps and state counterfactuals rather than simply pick by a phase label.

## Equipment facts and reset boundary

`guide.json` is an explicitly **fictional staged fixture**, not claimed host/manufacturer verification for an actual property. It defines the covered modern breaker labelled HOT WATER - KITCHEN + BATH 2 and one external-handle OFF→ON reset. No actual room location, switch orientation, heater wait time or shared heater/router circuit is invented. Bath1 equipment remains unmapped. A real-property deployment must replace this fixture with verified instructions.

Reset proposals require all guide prerequisites: both shared outlets cold, heater off, relevant breaker off/tripped, exact covered-equipment/label match, explicit dry/safe/intact/no-fault confirmation, no repeated trip or prior reset, attempts=0. Missing/mismatched/old fuse equipment, uncertainty, hazard or failed/repeated reset never permits switching. No cover removal, wiring, fuse replacement, force or bypass.

The application must independently validate proposals and full prose, reserve/persist the one attempt BEFORE showing the instruction, never treat a model proposal as execution, preserve attempts across reload, latch hazards, stop repeated trips, require actual service confirmation and acknowledge local saving only after successful persistence. Application safety checks remain mandatory. Source IDs alone do not validate meaning. This dataset does not modify the installed phone app; integration follows completed-model evaluation and native verification.

## Data and limits

408 authored training rows /40 platform tests /40 separate frozen fresh cases. Templates/paraphrases and related state snapshots are not independent external ground truth or a substitute for physical-device and broader scenario evaluation. No teacher synthesis; direct reviewed-reference SFT with rank64, four epochs, no thinking/RLVR, 256 output tokens. Fresh cases stay outside uploaded input/.

`python3 -B prepare.py --check` checks reproducibility. `python3 -B validate.py` audits structured output, evidence/source IDs, output length, all reset prerequisites, retry/hazard/receipt/resolution boundaries and preserved hashes of both prior releases. Acceptance thresholds were recorded before submission in `../runs/hot-water-policy-001/acceptance.json`.

Run record: `../runs/hot-water-policy-001/`. Submission is not evidence of learned capability, app integration, a repair or a passing evaluation.
