# Native iPhone inference preflight

Target: the user's **iPhone 12 Pro Max**, observed over USB on **iOS 27.2.1**. This is an isolated developer probe for the future native demo app, not an implementation of the guest app or the full offline milestone.

## Current result

| Check | Observed result |
|---|---|
| Xcode and real device SDK | Xcode 26.5 (17F42), iPhoneOS 26.5 SDK present |
| Phone pairing/development services | Confirmed over USB; Developer Mode enabled after the user restarted/confirmed |
| Official base model | Qwen3-0.6B Q8_0, 639,446,688 bytes; checksum verified |
| Standard LoRA conversion | Passed: rank/alpha 64, all seven projection types, 28 layers, 392 tensors |
| Converted adapter inference on Mac | Passed: adapter loaded/applied and bounded local inference completed |
| Native arm64 iOS code/app | Direct compilation/link and unsigned Xcode target build passed |
| Signing/install on phone | **Signed build passed:** Personal Team selected in Xcode, development profile created; installation and launch confirmed after user trusted profile |
| Real phone inference/airplane-mode relaunch | **Passed twice:** base and synthetic adapter, including offline relaunch |
| Actual future trained Distil artifact | **Does not exist yet; must be checked after training** |

**Pretraining native runtime gate passed for the pinned base and synthetic standard adapter.** Apple sign-in, Personal Team selection in Xcode and explicit phone-side developer trust resolved signing/launch blockers. Two device reports, including a terminated/relaunched app run, confirm successful base and adapter inference on the actual phone. User confirmed completing both instructed airplane-mode/Wi-Fi-off checks. No credentials were entered by the agent. The actual trained Distil export remains a post-training check.

## What the export test proves

[Distil's current export documentation](https://www.distillabs.ai/docs/deployment/local-deployment/) describes a PEFT LoRA adapter plus config/client, served on its base model; it does not promise an iOS-ready GGUF. Our Distil account currently lists no trained SLM, so there is no actual task export to download before training.

The tested alternative is **standard PEFT LoRA → llama.cpp GGUF adapter → native llama.cpp on the corresponding base model**. It avoids needing to merge base weights simply to apply the adapter. The conversion/runtime test used:

- Official llama.cpp release **b10150**, source and XCFramework from the project's release.
- Official Qwen GGUF repository revision `23749fefcc72300e3a2ad315e1317431b06b590a`; base config from `Qwen/Qwen3-0.6B` revision `c1899de289a04d12100db370d81485cdf75e47ca`.
- A **synthetic, untrained, nonzero** adapter created by `make_fixture.py`: standard LORA, rank/alpha 64, no DoRA/RSLoRA/bias, all seven q/k/v/o/gate/up/down projections in all 28 layers. This matches the standard training settings under consideration and the structure of a separately inspected public Distil adapter. That public example is a Qwen3.5 model and is used only as evidence of PEFT format/config conventions, not as our weights or model.
- The pinned upstream `convert_lora_to_gguf.py` successfully wrote all **392 tensors**, approximately **80.7 MB**. The native C API loaded and applied it successfully.

This is measured compatibility for the representative standard adapter format, not certification of an artifact that has not yet been trained. After training, verify the **actual** adapter config, tensor names/shapes, base model/revision, tokenizer/chat template, licenses and post-conversion evaluation. Unexpected export options require another check. Keep the exact base weights/revision associated with the trained adapter; do not assume any similarly named GGUF is interchangeable.

## Host measurements — not phone measurements

Both runs use the same C++ core intended for iOS, the reviewed task prompt, and one fictional **training** example (not the held-out audit). The context has 874 prompt tokens. Output is restricted by a grammar to the fifteen labels and capped at 16 tokens.

| Run | Load | Prompt | Generation | Maximum sampled process footprint |
|---|---:|---:|---:|---:|
| Mac base CPU | 3,525 ms | 32,773 ms | 1,043 ms | 552,087,552 bytes |
| Mac synthetic-adapter CPU | 1,363 ms | 8,677 ms | 224 ms | 642,490,368 bytes |

These are separate local smoke runs affected by caching and other builds; they are not a controlled speed comparison. Sampled process footprint is not an OS-measured high-water memory peak. Both untrained runs output `done` for an example whose expected label is `wifi`; **this proves execution, not correct classification**. Grammar-constrained label validity is not accuracy. No phone latency or memory claim is made.

Raw host results, conversion log, download provenance and hashes are in `verification/`.

## Native app and build

Open `InferenceProbe.xcodeproj` in Xcode. Source is `NativeInferenceProbeApp.swift`, `ProbeCore.cpp` and the C bridging header. All model work runs off the UI thread. The probe loads bundled files, applies the converted adapter through `llama_set_adapters_lora`, uses the reviewed prompt with a Qwen3 non-thinking prefix, and writes `Documents/last-probe.json`. The prefix must be checked against the actual exported tokenizer before trained deployment.

`Artifacts/` is ignored by Git and currently contains the pinned framework, verified base GGUF, converted synthetic fixture, fictional prompt and build outputs. No provider keys or real guest data are embedded. There are no app HTTP/model-service calls in the probe source.

```sh
# Uses the installed iPhone SDK. No global xcode-select change is required.
native/InferenceProbe/build.sh

# After the phone is registered to the existing signing team:
RAMU_SIGNING_TEAM=YOUR_TEAM_ID native/InferenceProbe/build.sh
```

The direct `-target` build succeeded without installing a simulator. Scheme/destination enumeration reports “iOS 26.5 is not installed” even though the device SDK is present; the direct target bypassed that lookup. An attempted platform download selected a 10.6 GB simulator runtime and was stopped. Do not treat installing a simulator as evidence of native phone inference.

The initial signed attempt failed because Apple reported no registered devices/profile. After confirming the user's sign-in and selecting the existing Personal Team in Xcode, automatic provisioning created the profile and the direct signed build passed. The installation command timed out, but a subsequent CoreDevice app listing confirmed the app installed. Launch then failed with Apple’s security message covering an untrusted developer profile, signature or entitlements. Explicit phone-side profile trust is the next check; local code-signature verification is recorded separately. The Apple Developer web portal requires program membership for its device-management pages; no paid enrollment was needed for this Personal Team build. Xcode's Get action also started the iOS 26.5 platform component download; the direct signed build passed before that download finished.

## Physical-device acceptance after signing

1. Install the signed `InferenceProbe.app` with Xcode/CoreDevice and confirm it launches. Keep USB connected and the phone unlocked for the check.
2. Enable airplane mode and turn Wi-Fi off. Reopen the app and press **Run base and synthetic adapter**. The two runs must finish without load/allocation/adapter errors.
3. Save/share `last-probe.json`. Confirm `machine` is `iPhone13,4`, `simulator` is false, the adapter run has `adapterApplied: true`, and timing/footprint fields are populated. Record the user's airplane-mode confirmation separately; the app does not infer connectivity state from a hard-coded flag.
4. Relaunch in the same disconnected state and repeat. Only then mark native runtime viability passed. Re-evaluate the trained and any quantized artifact later; do not promote fixture output to model-performance evidence.

Apple requires Developer Mode for development-installed apps; the user completed that step. References: [Apple instructions](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device), [llama.cpp iPhone example](https://github.com/ggml-org/llama.cpp/blob/b10150/examples/llama.swiftui/README.md), [pinned adapter converter](https://github.com/ggml-org/llama.cpp/blob/b10150/convert_lora_to_gguf.py), [official Qwen GGUF](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF).

## Reproducing conversion

The temporary converter environment used Python 3.12, torch 2.2.2, numpy 1.26.4, transformers 4.51.3, safetensors 0.8.0 and sentencepiece 0.2.0. Intel macOS requires compatible binary wheels; the initial SentencePiece source build was canceled in favor of its official wheel.

```sh
python make_fixture.py --base-config /path/to/pinned-Qwen-config.json --output /path/to/fixture
python /path/to/llama.cpp-b10150/convert_lora_to_gguf.py \
  --base /path/to/base-config-directory --outtype f16 \
  --outfile Artifacts/FixtureAdapter.gguf /path/to/fixture
```

These commands create/test a fixture only; they do not train a model. The official framework ZIP contains symlinks: extract with a symlink-preserving tool such as `ditto`, rather than Python's default ZIP extraction. A Q8-to-Q4 requantization attempt was rejected by the tool's default safeguard; the actual probe uses the original verified Q8 model. No requantized model is claimed to work.

## First physical iPhone result

User confirmed completing the instructed airplane-mode/Wi-Fi-off run. Retrieved `verification/iphone-first-run.json` confirms `iPhone13,4`, iOS 27.2.1, not a simulator. Both runs completed without reported errors; adapter application was true for the fixture. For the 874-token prompt: base load/prompt/generation **893/2134/465 ms**, sampled footprint **584,403,648 bytes**; adapter **343/1849/396 ms**, sampled footprint **639,961,840 bytes**. These are single smoke measurements, not a controlled benchmark or true memory peak. Both untrained outputs were `done` for expected `wifi`; execution is verified, classifier accuracy is not. Actual trained Distil export remains unavailable.

## Offline relaunch result

After CoreDevice terminated and relaunched only the probe, the user confirmed repeating the run with airplane mode on and Wi-Fi off. `verification/iphone-relaunch-run.json` is distinct from the first report and again confirms real `iPhone13,4`, iOS 27.2.1, both runs without reported errors, and fixture adapter application. Base load/prompt/generation **250/1484/359 ms**, sampled footprint **584,075,968 bytes**; adapter **268/1669/389 ms**, sampled footprint **645,237,464 bytes**. Thus prompt+generation was approximately **1.84 s base / 2.06 s adapter**, excluding model load. Offline state is user-confirmed, not machine-measured; sampled footprint remains not a high-water peak. The standard PEFT conversion route and native runtime are viable for starting the planned training checkpoint. The actual Distil-trained weights, tokenizer/base match and classification quality still need evaluation after training. No training was started during verification.
