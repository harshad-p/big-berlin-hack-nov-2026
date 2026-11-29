# Current hot-water checkpoint

The current default is the **Distil post-trained Qwen3-0.6B observation model** (SLM cb5a4f2f-9818-4e80-b206-0a69c4d4fe20), not the pretrained 1.7B experiment. The model interprets free text into room/heater/breaker/Wi-Fi observations; explicit application state selects short approved questions. Heater/breaker visibility needs deliberate safe/dry confirmation. No unknown reset/switching operation or shared heater/router circuit is invented. Water and Wi-Fi results are checked independently.

Native build4 bundles hash-verified original Qwen3-0.6B Q8 plus the **new hot-water adapter**, with strict structured parsing and verified adapter application. The previous Wi-Fi/flooding chats remain separate; current chat/draft persist under new keys. Requests are saved on device, never claimed received. `--hot-self-test` runs isolated actual-model checks and saves `Documents/verification/hot-natural-test.json`, leaving the guest chat unchanged. Physical/airplane acceptance is tracked in PROGRESS.md; initial pretrained1.7B trial failed and is retained as evidence.

Separate Qwen3-1.7B natural-prose job cd02b7f7-114c-4950-a934-9abe181ab50b is training on approved-meaning → natural reply examples. It is not yet integrated. The experimental natural writer/reviewer source is retained for later evaluation; it is not the current guest route.

Reproduce new domain checks with `swiftc OfflineDomain.swift FloodFlow.swift HotWaterDomain.swift HotWaterTests.swift -o /tmp/hot-checks`; execute that binary. Existing Wi-Fi/flooding checks remain in their own test entry points. Build with build.sh after providing the ignored model/adapter/XCFramework assets and a signing team.

---

# Native offline flooding demo

Current scenario: a guest arrives in an unfamiliar country, has no mobile data, and discovers water leaking in the fictional apartment. The installed **Ramu Kaaka** app uses the unchanged student002 adapter with a new classification prompt and application-owned emergency guide. **No flooding retraining was performed.** This is a controlled fictional demo, not a verified real-property emergency guide or general emergency assistant.

## Guest flow

1. Stay out of water/electrics; confirm an entirely dry route away from electrical equipment.
2. Use the saved reference to find the fictional blue KITCHEN WATER lever in the dry cabinet beside the sink.
3. Explicitly confirm the exact label/appearance before the app reveals the shutoff instruction. A model-only yes cannot authorize it.
4. Follow the matching fictional fixture instruction once. Force, unsafe/uncertain access, a different valve, continued flow or electrical danger stops equipment troubleshooting.
5. Ask whether escaping water stopped. Only guest-confirmed stopped flow becomes **Contained**. Plumbing still needs repair.
6. Save the incident on the phone, clearly **not received by support**. Chat and request identity survive relaunch. Backend reconnection sync is not implemented.

The reference is an original SwiftUI diagram, labelled fictional, not a real property photo. Do not operate real valves for this demonstration. The old Wi-Fi checkpoint/history is retained separately (`WifiPack.json`, old `offline-chat.json`, prior verification files). The water conversation uses `offline-water-chat.json` and a separate draft key.

## Test on iPhone

Enable airplane mode, explicitly turn Wi-Fi off, and keep USB connected/unlocked for result retrieval. Open Ramu Kaaka → Get help. Use fictional statements only:

- Type: “I just arrived and water is pouring from under the kitchen sink.”
- Choose **Clear and dry** only as the fictional scenario answer.
- Type: “I see the blue lever with KITCHEN WATER printed on it.”
- Choose **Exact match** for the fictional reference.
- Type: “I have moved the lever to CLOSED.” Do not move a real valve.
- Type: “The water has stopped coming out now.”

Expect a containment confirmation, plumbing-repair caveat and not-received status. Relaunch while still disconnected to check persistence. Stop/unknown options intentionally retain a local pending report rather than inventing a repair or dispatch.

## Implementation and build

`flood-guide.ts` defines the user-approved fictional guide and transfer prompt. `FloodFlow.swift` owns safety, the two explicit authorization gates, bounded instructions and containment semantics. The existing on-device provider uses the original hashes/weights; model input now preserves the canonical training key order instead of sorted dictionary order. Local prompt-transfer tests were sensitive to key order: this is a limitation, not evidence of broad robustness.

`prepare.ts` now generates the flooding `OfflinePack.json` by default and preserves `WifiPack.json`; `--wifi` selects the previous pack for development. Native assets stay ignored under `Artifacts/` and `../InferenceProbe/Artifacts/`.

```sh
node --import tsx native/OfflineDemo/prepare.ts
RAMU_SIGNING_TEAM=YOUR_TEAM native/OfflineDemo/build.sh
```

Native checks (no model/network calls): compile `OfflineDomain.swift` + `FloodFlow.swift` + `FloodTests.swift`, then run with OfflinePack.json. The prior DomainTests.swift runs with WifiPack.json. Both use a temporary module-cache directory via swiftc. **50 flood checks and 55 previous regression checks passed**, including wet-electrical overrides, uncertainty, false safe guesses, exact-match authorization, no forced/repeated action, no false containment/repair/receipt, all-label emergency latching and persistence.

`--self-test` launches isolated app-service checks with real trained-model inference, two explicit safety/matching choices, local containment/report persistence, and an injected wet-electrical override. It never touches the guest's current chat and writes `Documents/verification/flood-self-test.json`. It is not UI automation or airplane-mode proof. Obtain user confirmation and verify the saved chat/relaunch separately.

## Evidence and limits

Local checks are exploratory scripted tests, not held-out accuracy. Initial prompt transfer gave 5/8, including an electrical-risk miss; exact canonical full-state scripted inputs then gave 4/4. Raw checks are preserved under verification/. This Wi-Fi-trained adapter is not independently validated for water emergencies. Application code must remain the safety authority; bounded heuristics still cannot cover arbitrary hazards. No new Distil jobs/credit spending or training-set/test-set changes.

Installed signed build 2 is separate from InferenceProbe, using bundle org.ramukaaka.OfflineDemo. Actual updated-phone service acceptance and manual disconnected UI/relaunch status are recorded under verification/ as observed. No native online voice, real host contact, automatic dispatch or backend sync. Full M5 remains incomplete beyond this focused offline checkpoint.

## Actual iPhone flooding service result

`verification/flood-iphone-service-check.json` confirms passed on iPhone13,4/iOS27.2.1: four actual student002 adapter-backed free-text turns correctly selected urgent/yes/done/fixed for this script, with two explicit safe-route/exact-match controls. Inference excluding model load was 1029.7/1076.2/1351.4/1075.6ms; model load 434.9/256.5/208.4/205.0ms. Containment, persistent reload, one pending request and wet-electrical override passed. Plumbing repaired=false and support received=false. Initial iOS signing/trust launch rejection resolved after the user enabled internet and confirmed opening; no security protections were bypassed. Airplane-mode relaunch remains pending user confirmation. This is scripted service acceptance, not broad water-emergency validation or UI acceptance.

## Disconnected relaunch passed

User explicitly confirmed airplane mode on and Wi-Fi off, with USB connected/unlocked. After CoreDevice terminated/relaunched the app, a distinct successful `verification/flood-iphone-airplane-relaunch.json` was retrieved. Four real trained-adapter turns again produced urgent/yes/done/fixed for the script, with two explicit confirmations; inference 1026.9/1068.1/1112.8/1070.5ms excluding load. Containment, persistence reload, one unsent pending report and electrical guard passed. App left in normal guest mode. Manual guest UI flow is still not independently observed; no full-M5 sync or broad safety claim.
