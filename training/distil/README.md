# Ramu Kaaka local-model training

Status: the six flagged decisions are resolved and the [clean v2.1 training dataset](datasets/v2.1-clean/README.md) is prepared: **254 training rows, 61 unchanged test rows, 31 reserved audit rows**. Use that release and its validation commands for the fifteen-label specialist. Both original samples and earlier task revisions remain historical artifacts. The clean dataset is uploaded and [teacher evaluation is complete](runs/teacher-eval-001/RESULTS.md): **60/61 correct labels (98.36%)**. Model training has not started.
User confirmed Distil account/credits and clarified the target on 2026-11-28: our own Arbio-style demo app running natively on an **iPhone 12 Pro Max**, not Arbio's actual app or a browser. This changes the deployment target; it does not establish a native app exists. The current application is Next.js.

## What the model learns

Interpret an English guest message using the active question and procedure state. Return one of the application's ten intent labels. Application code uses that label to select and validate an approved reply, track attempts and stop unsafe/repeated checks. The model does not generate repair instructions or execute ticket updates.

`done` means an action was completed; `fixed` requires guest-confirmed working Wi-Fi. A direct yes/no to the working-now question uses `yes`/`no`. `urgent` overrides ordinary troubleshooting; a previously urgent session stays urgent. `human` requests a person or host contact. `greeting` handles a standalone salutation. `unknown` covers unsupported/ambiguous requests and unapproved instructions.

Examples use fictional messages and state derived from the current approved procedure. No guest logs, real credentials or apartment passwords are uploaded. `cases.json` is the editable source; JSONL files are generated from it. These are authored seed examples, not representative production traffic or independently reviewed labels.

## Files and checks

| Path | Purpose |
|---|---|
| `input/train.jsonl` | 60 seeds, six per label; usable for synthetic generation |
| `input/test.jsonl` | 40 platform evaluation rows, four per label; never generation exemplars |
| `evaluation/audit.jsonl` | 20 additional checks, two per label; keep out of platform uploads and all prompt/generation work |
| `input/job_description.json` | Fixed classification contract and generation instructions |
| `input/config.yaml` | Candidate model and small 128-row generation run |
| `manifest.json` | Counts, knowledge version and hashes |
| `prepare.ts` | Replays approved state, checks labels/duplicates and prepares JSONL |
| `score.ts` | Scores exported predictions without provider calls |

Run from the project root:

```sh
node --import tsx training/distil/prepare.ts --check
```

This checks all labels are present, rejects normalized duplicate utterances across splits, validates each phase against real procedure transitions, and detects stale generated files. It cannot prove semantic labels are correct. Review `cases.json`, especially urgency, negation, human requests and completion vs. success. After an approved edit, regenerate with `node --import tsx training/distil/prepare.ts` and rerun the check. Additional semantic paraphrases may remain across splits; this is a small first evaluation, not a robust generalization benchmark. Once scored, freeze the files/hashes and reserve a new untouched audit set after any tuning informed by the audit.

## Native iPhone prerequisite

Candidate: `Qwen3-0.6B`, thinking disabled. Its size and classification-only output make it a candidate, not a measured recommendation. Finalize the student only after this check:

1. Build a minimal native inference harness using a pinned llama.cpp revision and a GGUF of the exact candidate base model. The official [iPhone example](https://github.com/ggml-org/llama.cpp/blob/master/examples/llama.swiftui/README.md) requires Xcode and an XCFramework. Installation/signing and a physical-phone run are separate from this web project. A native bridge or app wrapper is future implementation work, not delivered here.
2. Load on the actual iPhone 12 Pro Max; measure model bytes, cold load, peak memory, classification latency and repeated turns. Test airplane mode, relaunch and on-device storage. Agree acceptable limits from those measurements; there are no measured budgets yet.
3. Confirm that the resulting Distil adapter for this exact student can be converted and loaded by that pinned runtime. Distil currently documents a [LoRA adapter plus base weights served with vLLM](https://www.distillabs.ai/docs/deployment/local-deployment/); its documented export is not an iOS-ready model. Possible conversion routes are [GGUF LoRA conversion](https://github.com/ggml-org/llama.cpp/blob/master/convert_lora_to_gguf.py) or [merging with PEFT](https://huggingface.co/docs/peft/en/package_reference/lora) followed by GGUF conversion/quantization. Neither route has been exercised on this export. Preserve licenses, tokenizer, chat template and the task prompt.
4. Re-evaluate the **converted/quantized** trained model on-device; cloud scores do not establish phone behavior. Download/packaging of the app, guidance and model and ticket sync remain separate M5 acceptance checks.

Training data preparation can proceed alongside other milestones. PLAN.md requires runtime verification before training; this pack does not waive that gate. No phone access or Xcode/signing verification has occurred here. A Mac server or cloud endpoint is not a substitute for offline inference on the phone.

## Distil workflow after runtime verification

The official [task selection](https://www.distillabs.ai/docs/build/task-selection/) now implements classification using `question-answering`, label-only assistant messages, and a label mutator. The files use the current `messages` JSONL format, not legacy `task: classification` or question/answer columns. Confirm with the installed CLI version before uploading.

1. Install the current CLI using the [official setup](https://www.distillabs.ai/docs/getting-started/overview/); it was absent from PATH when preparing this pack. Run `distil auth`, then `distil whoami` and `distil billing balance`. Authenticate in your own account; never paste tokens into chat or datasets. Account/credit readiness is user-reported until CLI access is checked.
2. Check the local data, then upload **only** the input directory:

   ```sh
   node --import tsx training/distil/prepare.ts --check
   distil dataset create --data training/distil/input --output json
   ```

   Save the returned dataset ID. Do not upload the parent folder or the audit file.
3. Use `distil teacher-evaluation create-from-dataset --dry-run DATASET_ID` to inspect price/balance; then the same command without `--dry-run` starts the teacher job. Poll `distil teacher-evaluation status TEACHER_EVALUATION_ID` and inspect metrics/predictions. Correct inconsistent task/labels before synthesis; changing the task requires a fresh comparable evaluation.
4. Price and run `distil dataset generate-synthetic-data-train --dry-run DATASET_ID`, then without `--dry-run`. The provided config targets only 128 extra rows for inspection. Save the **new dataset ID** returned by generation. Monitor it with `distil dataset status GENERATED_DATASET_ID`; download/review rows using the CLI download command. Check all ten labels, valid contexts, no copied evaluation inputs and no false resolution. Review actual CLI flags using `--help`. Expand only after the smoke rows are acceptable, with a revised full config and an explicit target/price; do not silently accept the platform's 10,000-row default.
5. Price and start `distil slm create-from-dataset --dry-run GENERATED_DATASET_ID`, then without `--dry-run`. `slm create-from-dataset` trains; `slm create` only registers an existing export. Record dataset/teacher/model IDs and configuration. Poll `distil slm status SLM_ID`; a successful status command does not mean training succeeded. Require the reported job status to be `JOB_SUCCESS` before downloading.
6. Fetch `distil slm metrics SLM_ID` and `distil slm download-predictions SLM_ID`; download the adapter using `distil slm download --destination training/distil/artifacts/SLM_ID SLM_ID`. Add large downloads to a project-local ignore before downloading. No download is started by this pack.

Commands follow the inspected [CLI reference](https://www.distillabs.ai/docs/reference/cli/) as of 2026-11-28. Each price estimate applies to one stage; it is not the total pipeline price or evidence the job has started. There are no recorded charges or performance results yet.

## Evaluation and handoff

Run base, trained, converted/quantized trained, and a cloud comparison using the **same locked inputs and task prompt**. Score raw label outputs with exact match; inspect the per-label confusion matrix, invalid outputs, urgent misses, unsupported false positives and premature resolution. Require no urgent misses or premature resolution in these small checks as a minimum gate, without claiming that passing proves safety. Investigate all human/unknown failures before release.

For offline scoring, normalize each model's exported results into one record per zero-based input line, keeping every failure:

```json
{"index":0,"prediction":"wifi","latencyMs":123}
```

`prediction` must be the raw label output; use an empty string for a failed call. `latencyMs` is optional and must be measured, not invented. This example illustrates the file shape, not a measured result. Do not copy golden labels into a file and call it model performance. Distil prediction exports may need a separate conversion to this shape.

```sh
node --import tsx training/distil/score.ts test /absolute/path/predictions.jsonl actual-model-id
node --import tsx training/distil/score.ts audit /absolute/path/audit-predictions.jsonl actual-model-id
```

Use `test` for development comparisons. Reserve `audit` for the final check and never use its failures as further training examples while still claiming an untouched audit. Report accuracy plus row counts, per-label errors, p50/p95 measured latency, runtime/model revisions, quantization, download size, peak phone memory and OS/app build. Base/cloud comparison and physical iPhone execution are pending. A large model is needed only for training-data generation/evaluation; phone inference must make no cloud call.

## Student training 001

User authorized training after the native iPhone preflight passed. Qwen3-0.6B run `35089107-4907-48dc-b35f-df0ac7b4d747` completed on the frozen clean dataset, with no additional generation or reserved audit upload. See [run record](runs/student-001/RESULTS.md). Student001 scored 57/61 on the original platform test; its actual adapter was converted and executed locally during student002 work. No application model integration or actual-trained-weight phone verification is claimed.

## Targeted retraining v2.2

User authorized the follow-up on four first-model errors. The [new release](datasets/v2.2-targeted/README.md) clarifies recurrence, corrects two old training labels and adds 84 contrast examples; the 61-test file is unchanged and 44 fresh diagnostic cases are kept out of training. [Run002](runs/student-002/RESULTS.md) records training and local fresh comparisons. The original test now serves as a regression set, since its errors informed this revision.

Student002 completed: original test **59/61**, fresh local diagnostic **41/44**. All four first-model mistakes corrected; a fresh suspected-gas-leak miss still blocks standalone safety approval. See [the completed results and remaining errors](runs/student-002/RESULTS.md).

## Requested hot-water training

New scenario-specific task: [hot-water dataset](hot-water/README.md), with 616 reviewed training examples, 40 platform tests and 40 separate fresh cases. Covers Bath1/Bath2/Kitchen, shared Kitchen/Bath2 hot-water branch, heater/breaker observations and independent Wi-Fi verification. No unknown electrical-reset instructions are generated. [Run record](runs/hot-water-001/RESULTS.md). This differs from the Wi-Fi-trained adapter used in the earlier flooding prompt experiment.
