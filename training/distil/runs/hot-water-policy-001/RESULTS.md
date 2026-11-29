# Corrected hot-water action policy

User explicitly requested training the 0.6B SLM to choose troubleshooting steps and generate natural replies, including an appropriate breaker-switch action, while keeping application safety checks.

Dataset **99fdf503-2c2e-4b53-9e8c-64f1f5f191f2** uploaded JOB_SUCCESS. Student **7c6faf3b-4fc0-4c9f-9e1a-0863ba3ede0e** confirmed JOB_RUNNING. Quote **$0.1048812**, displayed **$0.11**. No additional synthesis/teacher job. Qwen3-0.6B, LoRA rank/alpha64,4 epochs, no thinking/RLVR,256 output tokens.

408 authored train /40 platform tests /40 frozen local fresh. Input contains the saved fictional guide, constant catalog and actual evidence/attempt state; no preselected action/question. Model outputs nextAction, exact evidence, guideIds and natural reply. Full resolution path includes one guarded exact-match breaker reset, held-ON check, heater, both shared water outlets and independent Wi-Fi confirmation. Unsafe/missing-guide/repeated-trip/failed-reset cases stop. Manual labels/template-related splits are not independently reviewed external ground truth.

Data reproducibility and safety audit passed; prior observation and natural-reply release hashes remain unchanged. All reset reference rows satisfy all saved-guide preconditions and attempt=0. Fresh rows excluded from upload. Acceptance thresholds recorded before submission.

No native runtime/phone installation or current application safety check was changed by this submission. The existing app still runs the previous observation-only model until the new candidate passes evaluation and integration. No success, natural-language capability, real-equipment verification or repair claim follows from a running job.
