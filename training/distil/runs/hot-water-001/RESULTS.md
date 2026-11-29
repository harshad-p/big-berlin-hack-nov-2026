# Hot-water student001

New supervised Qwen3-0.6B task: user-provided Bath1/Bath2/Kitchen and shared Kitchen/Bath2 hot-water branch; missing hot water plus no cellular data/failed apartment Wi-Fi; read-only heater/labelled-breaker observations; independent water/Wi-Fi test results. No unprovided real electrical-reset instructions or shared heater/router circuit assumed.

Dataset b01b828a-51f3-4dcf-b84c-5ec968e673fb:616 train /40 platform test /40 separately frozen fresh. Training quote$0.0521784/displayed$0.06. Teacher quote$0.3399782/displayed$0.34. No extra synthesis or use of teacher predictions as training labels.

## Teacher checkpoint

Teacher81e56c77-d058-4eea-b58b-b363102c413a completed. Strict eight-field JSON semantic match **7/40 (17.5%)**, one duplicate-key invalid JSON, zero urgent misses/false urgent/false working fields. Most errors were intent convention, location copied from active focus, and prior wifi:not_working copied into a latest-message patch. Water-room/heater/breaker fields were39/40 each, including the invalid row; do not confuse that with overall task correctness. All original authored labels/instructions/test bytes are retained; teacher predictions are not training targets. This is a difficult custom observation-patch contract, and teacher scores do not establish student capability. Student acceptance thresholds were recorded before training; no readiness claim until evaluation.

Student 2e9d7ac4-91e7-4b4b-aa81-594425a751b9 training submitted; student metrics, export conversion and fresh local checks pending. Current phone app remains the earlier flooding build and cannot consume this new JSON contract yet. No claim that heater power repairs hot water or Wi-Fi without separate guest observations.

## Previous-adapter baseline

The Wi-Fi-trained student002 adapter with the new hot-water system prompt, same base Q8_0/runtime and frozen fresh40 cases scored **1/40 (2.5%)**, with22 invalid outputs and2 urgent misses. No output repair or grammar was applied. This compares adaptation to the new eight-field contract, not the old Wi-Fi task. It does not establish the performance of the new student. Raw predictions/settings/input hash are in `fresh-old-adapter-baseline/`. Temporary baseline server stopped after completion.

## User-requested restart

Cancellation requested and confirmed JOB_STOPPED. Replacement: ../hot-water-002/, cb5a4f2f-9818-4e80-b206-0a69c4d4fe20. Same dataset/settings; original held-out cases unchanged. No public undo-cancellation/resume endpoint found.
