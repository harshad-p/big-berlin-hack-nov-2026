# Native offline Wi-Fi demo — M5 phone checkpoint

Independent fictional Arbio-style demonstration for the iPhone 12 Pro Max. Separate app **Ramu Kaaka**, bundle `org.ramukaaka.OfflineDemo`; existing web app and InferenceProbe are preserved. Uses the current Distil student002; retraining is deferred.

## What this build does

- Native My stay, Apartment guide and Get help tabs; all apartment facts come from the existing fictional apartment fixture.
- Bundled Qwen3-0.6B Q8_0 base plus actual trained rank64 adapter from SLM `8f425d8c-2beb-4658-bc4b-8acec30c3e6b`. Startup streams/checks both asset SHA256 hashes before enabling the chat. No download or cloud inference is required after installation.
- Native llama.cpp b10150 classifies free text on the phone. The bounded label grammar constrains format only; application code owns facts, replies and state transitions. Explicit visible buttons supply the guest's selected answer directly.
- Application checks run before model decisions: gas/fire/electrical danger, latched urgent state, clarification, third-party restoration without personal verification, and completion with failed outcomes. Confirmed success is required for free-text resolution; completing a step alone is not resolution. Repeated equipment checks are blocked. These English heuristics are bounded demo safeguards, not comprehensive emergency detection.
- Conversation, attempted steps, pending-request identity and local confirmation are written atomically before the UI acknowledges them. Draft text survives relaunch. Corrupt/stale saved state produces an honest unavailable notice without deleting it. New chat archives the previous session; it cannot clear urgent state.
- Handover is **saved on this iPhone and not received by support**. Its stable session ID deduplicates local requests. A pending request and subsequent outcome stay in the same saved conversation. No host contact or dispatch is claimed.

**Scope limit:** this checkpoint is the working native offline Wi-Fi demo, not full M5 acceptance. Backend reconnection sync, authoritative support receipts/conflict handling, and native online Gemini/Gradium continuity remain unimplemented. Reconnecting does not mark a request received. Offline voice remains deferred. The trained model still has known gas/clarification/failure errors, so it is never the sole application safety authority. Physical phone acceptance is recorded in `verification/` once observed.

## Build

Prerequisites: Xcode26.5, existing Apple development team/paired Developer Mode phone, and the previously verified ignored assets under `native/InferenceProbe/Artifacts/`: Probe.gguf, llama.xcframework, Student002/adapter.gguf. The repository intentionally excludes large weights/framework/build outputs.

```sh
node --import tsx native/OfflineDemo/prepare.ts
mkdir -p native/OfflineDemo/Artifacts
cp native/InferenceProbe/Artifacts/Student002/adapter.gguf native/OfflineDemo/Artifacts/TrainedAdapter.gguf
RAMU_SIGNING_TEAM=YOUR_TEAM native/OfflineDemo/build.sh
```

`OfflinePack.json` is generated from `src/lib/support/apartment.ts`, canonical procedure replies/transitions and the frozen v2.2 training task. The generator verifies the existing base and actual trained-adapter hashes. Exported Qwen non-thinking template was checked against the shared C++ bridge's single-turn prefix. The app uses the shared native bridge without modifying the original probe.

## Focused checks

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swiftc \
  -module-cache-path /private/tmp/ramu-swift-module-cache \
  native/OfflineDemo/OfflineDomain.swift native/OfflineDemo/DomainTests.swift \
  -o /private/tmp/ramu-domain-tests
/private/tmp/ramu-domain-tests native/OfflineDemo/OfflinePack.json
```

Domain checks cover positive/mixed/negated gas/fire/electrical reports, emergency latching across every model label, the remaining observed classifier errors, conversation controls, success confirmation, no repeated attempts, pending deduplication, disk reload, corrupt/stale state and failed writes.

The launch argument `--self-test` exercises app services with real on-device trained-model inference and isolated scratch state, not automated UI taps. It writes `Documents/verification/m5-self-test.json`; the guest conversation is not mutated. It checks three actual inference turns, local resolution, disk reload, pending deduplication and gas/latch overrides. It does not prove airplane mode; obtain user confirmation separately and repeat after process relaunch. It also does not substitute for a manual guest UI check.

## Quick manual demo

1. Open Ramu Kaaka. Wait for Offline pack ready. My stay and the guide have the fictional Wi-Fi details.
2. Enable airplane mode and turn Wi-Fi off. Keep USB connected/unlocked for result retrieval.
3. Get help: type “The apartment Wi-Fi isn't working.” The model runs locally. Select Yes → Done → Fixed to demonstrate local resolution without a false completion claim.
4. Relaunch: the conversation and confirmation should remain saved. New chat archives it for another scenario.
5. To demonstrate unresolved help, select Wi-Fi isn't working → No → Light off; type “The socket is on but I remain offline.” The application saves a handover as not received. Do not actually operate apartment equipment in this fictional test.

No provider keys, real guest data, real property integration, training calls or network inference are included. Network.framework observes interface availability only; it does not establish support receipt or internet reachability.

## Physical-device service check

Installed and launched on the actual iPhone12ProMax/iOS27.2.1 after USB connection/unlock. `verification/iphone-service-check.json` confirms all three calls used the actual trained adapter. Inference excluding model loading: **3151/2394/2454ms**; load **1262/267/229ms**. Service checks passed local resolution, disk reload, stable pending identity, gas override and urgent latch. These are sampled demo timings, not latency guarantees. Raw labels were wifi/yes/echo; the third completion utterance was imperfectly classified as echo, so the explicit Done control completed the procedure. No accuracy or safety guarantee follows from the service-check pass. User airplane-mode/UI/relaunch acceptance is separate and pending.
