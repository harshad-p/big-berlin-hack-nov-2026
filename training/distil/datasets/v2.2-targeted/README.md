# Targeted retraining v2.2

338 training examples: the frozen 254-row release with two generic-recurrence labels corrected (rows 30/211), plus 84 new targeted examples. New episode/generic recurrence uses wifi; explicit failed brief recovery or ongoing attempted failure uses still_broken. Urgent state always overrides guest reassurance or controls. Completed action plus failed outcome is still_broken; completion without outcome is done. Hazard negation/maintenance is contrasted with affirmative, mixed and uncertain current danger.

Original 61-row test bytes are unchanged. The 31 reserved audit rows remain outside uploads. The 44 assistant-authored fresh diagnostic cases were frozen before retraining, excluded from training/upload and exact-normalized duplicate checked against train/test/audit. They target known failure categories, so they are not an independent broad benchmark. No test wording was copied into training; the original four errors stay as regression cases.

Reproduce with `python3 training/distil/v2/strengthen.py`; verify with `--check`. Focused tests include approved complete context validation, held-out isolation and byte/hash preservation. Config retains Qwen3-0.6B, seed124, no thinking, four SFT epochs, rank/alpha64, no RLVR, no internal trainer test-set checkpoint selection, and zero extra generation. No application provider/runtime code was changed.

Run details and eventual results: `training/distil/runs/student-002/`. Fresh local comparison uses the same revised prompt for both old and new adapters, deterministic decoding with no grammar or app safety override. It is a Q8_0-converted-adapter evaluation on the Mac, separate from Distil platform sampling and phone measurements.

## Completed run002

Distil JOB_SUCCESS. Original test 59/61, all four previous mistakes corrected; two new clarification errors remain. Frozen fresh local diagnostic 41/44 vs baseline 29/44; urgent misses 4→1 and false urgent 4→0. A suspected gas leak was misclassified as unknown, so standalone safety routing is not approved. Full methods/errors: [results](../../runs/student-002/RESULTS.md). No data/labels were changed after seeing either model’s fresh predictions.
