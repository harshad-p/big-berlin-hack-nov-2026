# Integration references

## Arbio visual reference

- [Public guest login](https://guest.arbio.com/auth/login), inspected visually and via computed styles on 2026-11-28. Observed white `#ffffff`, light gray `#f3f3f3`, near-black `#121212`, dark navy `#00091d`, and muted text `#5f5c70`. Rounded controls and a lime accent in the public artwork inform the prototype. `#dceb85` is our visually chosen lime accent, not a verified official brand token.
- [Public corporate site](https://arbio.com/en), visually inspected during design discussion. It links guests to the reservation login; it is not evidence of the logged-in guest interface.
- This is an independent Arbio-inspired demonstration, not an exact clone, approved design system or integration into Arbio's app. No authenticated guest pages were accessed. The apartment illustration is original inline SVG; typography uses system fallbacks, not Arbio's licensed font.

## Gemini

Official documentation inspected on 2026-11-28 during live M1 conversation verification.

| Resource | Use | Verification |
|---|---|---|
| [Thinking levels](https://aistudio.google.com/docs/thinking#thinking-levels) | Low thinking for constrained procedure selection; Gemini 3.8 Flash supports low, medium and high. | Documentation inspected; live checks recorded in PROGRESS.md. |
| [generateContent configuration](https://aistudio.google.com/api-reference/generate-content) | REST `generationConfig.thinkingConfig.thinkingLevel`; Gemini 3+ supports this configuration. | API reference inspected before changing the adapter. Older model families retain their default configuration. |

## Gradium

Links supplied by the user; technical pages and repository overview inspected on 2026-11-28. Recheck current documentation when implementing. Never store coupon codes, API keys, or account credentials here.

| Resource | Use | Verification |
|---|---|---|
| [Official examples](https://github.com/gradium-ai/examples) | Reference integration patterns. `genz-translator` demonstrates streaming speech-to-text; `offline-dino-game` demonstrates browser Phonon. Keep our Gemini reasoning and shared support service. | Repository overview inspected; individual implementations not audited. |
| [Coupon redemption](https://mesquite-pyrite-bca.notion.site/redeem-coupon) | User-supplied credit redemption/challenge resource. | Page contents could not be retrieved; do not assume its instructions or redeem anything automatically. |
| [Speech-to-text overview](https://docs.gradium.ai/guides/speech-to-text-overview) | M2 spoken input; streaming transport and browser authentication guidance. | Overview inspected. |
| [Text-to-speech overview](https://docs.gradium.ai/guides/text-to-speech-overview) | M2 spoken output; REST vs. streaming transport guidance. | Overview inspected. |
| [Phonon](https://gradium.ai/phonon) | On-device text-to-speech; browser runtime reference if offline voice is revisited. | Product page inspected; no device/runtime test performed. |

## Scope and eligibility notes

- User reports that the redemption instructions allow entry from any main track and accept one working voice feature, including speech-to-text, text-to-speech, or Phonon. This is user-supplied guidance, not independently verified event rules; the earlier local brief emphasized the realtime API.
- User authorized M2 on 2026-11-28: online Gradium voice with Gemini reasoning. M3 was separately authorized on 2026-11-29; its local inbox does not add a host/provider delivery integration.
- Phonon generates speech; it does not provide offline speech recognition or reasoning.
- User decision: do not prioritize standalone offline text-to-speech. M5 remains offline text support; revisit Phonon only if reliable offline speech recognition is added. No new Phonon milestone is planned.

### M2 implementation documentation check — 2026-11-28

Re-inspected the STT/TTS overviews and technical guides during implementation:

- [Browser WebSockets](https://docs.gradium.ai/guides/browser-websockets): server GET `/api/api-keys/token`, single-use token with expiry, browser `?token=` authentication. Documentation requires client authentication; this prototype has no real stay authentication, so voice is restricted to same-origin localhost and an existing demo session until that boundary is implemented.
- [Browser microphone recipe](https://docs.gradium.ai/guides/recipes/browser-microphone-stt): PCM mono capture; AudioWorklet recommended over deprecated ScriptProcessorNode.
- [STT WebSocket](https://docs.gradium.ai/guides/speech-to-text): setup/ready, sample-rate-specific PCM input, timestamped text segments and terminal EOS. The user-approved persistent Talk mode now consumes semantic VAD: select the 2-second horizon above 0.65, then flush captured samples and end the stream before submitting the final transcript. Done speaking remains an alternative. Rechecked the official STT guide during this refinement; live generated-audio VAD evidence is in `m2-voice-vad.json`.
- [TTS REST](https://docs.gradium.ai/guides/text-to-speech-rest): finished text via POST `/api/speech/tts`, `voice_id`, WAV output and `only_audio: true`. Example English voice `Bla6SbVMczYnOhfK` is the configurable default. REST is selected because support replies are complete validated blocks.

Documentation inspection verifies the intended protocol, not account access, live provider compatibility or device audio behavior. See PROGRESS.md for the actual checks performed.

## Distil Labs and native iPhone deployment

Official pages inspected on 2026-11-28 for user-authorized parallel training preparation. No event eligibility, account access, spending or live model result was verified.

- [Task selection](https://www.distillabs.ai/docs/build/task-selection/): classification is now `question-answering` with label-only outputs and a label mutator; legacy `task: classification` is rejected.
- [Dataset preparation](https://www.distillabs.ai/docs/build/dataset/question-answering/), [job description](https://www.distillabs.ai/docs/reference/job-description/) and [config](https://www.distillabs.ai/docs/reference/config/): `messages` JSONL; fixed task contract; independent test rows. The prepared bundle is in `training/distil/`.
- [Supported models](https://www.distillabs.ai/docs/reference/supported-models/): `Qwen3-0.6B` is a listed candidate for the narrow phone classifier; no on-device compatibility or latency is established by the catalog.
- [CLI reference](https://www.distillabs.ai/docs/reference/cli/): dataset → teacher evaluation → synthetic train generation → SLM training. Billed creates accept `--dry-run`; generation returns a new dataset ID. Older model/seed-dataset tutorials differ from current commands.
- [Local deployment](https://www.distillabs.ai/docs/deployment/local-deployment/): download contains a LoRA adapter, not base weights or an iOS-ready binary; documented serving uses vLLM and explicitly excludes Ollama. Native conversion remains unverified.
- [llama.cpp iPhone example](https://github.com/ggml-org/llama.cpp/blob/master/examples/llama.swiftui/README.md), [GGUF conversion](https://github.com/ggml-org/llama.cpp/blob/master/docs/models.md), [LoRA conversion](https://github.com/ggml-org/llama.cpp/blob/master/convert_lora_to_gguf.py), [PEFT merging](https://huggingface.co/docs/peft/en/package_reference/lora): possible native export path, inferred by combining the documented capabilities; not tested with a Distil export or this iPhone. Requires verification before training.

User confirmed an account and hackathon credits, then clarified the target is **our own Arbio-style native demo app on an iPhone 12 Pro Max**. This is not access to Arbio's actual app. Current app code remains a web prototype; data preparation does not implement native deployment.

### Browser playback check — 2026-11-28

[MDN Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) and [decodeAudioData](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData) inspected for the browser playback fix. Create/resume the output context in the user's Talk gesture, then decode complete Gradium WAV replies for later playback. Context activation is retained independently from temporary microphone contexts. No autoplay policy or browser permission setting is bypassed or changed.

### Natural Gemini authoring — 2026-11-29

[Official structured outputs](https://aistudio.google.com/docs/structured-output) rechecked before the proposal/review implementation. JSON schemas constrain response shape; they do not replace application validation of factual meaning, actions or guest evidence. The existing `generateContent` REST transport and available configured model are retained. The application performs separate writer/reviewer calls with bounded repair; this is an application design and not a provider guarantee of hallucination-free output. Live results are recorded in PROGRESS.md.

### M2 latency follow-up — 2026-11-29

[Google's Gemini 3.8 Flash guide](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/guides/gemini-3-8-flash) rechecked: LOW is supported; MINIMAL is unsupported for the configured model. Kept LOW and the separate semantic review; reduced repeated request data and replayed existing approved text for clear repeat requests. This does not establish a guaranteed latency for novel replies.

### M2 low-latency profile and speech streaming — 2026-11-29

- [Gemini 3.6 Flash and 3.5 Flash-Lite](https://aistudio.google.com/docs/whats-new-gemini-3.6): current production model IDs and different model purposes. The account model-list API confirmed availability before live evaluation. Selected Flash-Lite normal authoring plus full-Flash review/repair; all use LOW after minimal-thinking evaluation exposed mistakes. The older 3.5 Flash alias is deprecated/routed to 3.6; the app selects explicit current IDs.
- [Gradium TTS REST](https://docs.gradium.ai/guides/text-to-speech-rest) and [request reference](https://docs.gradium.ai/api-reference/endpoint/tts-post): raw streaming output and `pcm_48000`. Live raw-PCM responses used `application/octet-stream`; only the authenticated server route assigns the verified audio format/rate for browser playback. First chunk and complete-file latency were measured separately.
- [Gradium STT](https://docs.gradium.ai/guides/speech-to-text): semantic horizons predict continued silence; they are not literal fixed silence timers. Retained the existing 2-second horizon/0.65 threshold during the response-path optimization, without trading guest cutoff risk for speed.

### M2 Safari silence diagnosis — 2026-11-29

[WebKit issue 202846](https://www2.webkit.org/show_bug.cgi?id=202846) describes output remaining silent/stalled despite a running context and a suspend/resume workaround. [MDN AudioContext.resume](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume) documents context resumption. These support the recovery approach, but do not establish the exact browser/hardware cause in this session. Actual acceptance evidence is the user's audible Safari test and successful existing-conversation reply after the fix.

### Distil training submission — 2026-11-29

Rechecked official [CLI](https://www.distillabs.ai/docs/reference/cli/), [configuration](https://www.distillabs.ai/docs/reference/config/), [model training](https://www.distillabs.ai/docs/build/model-training/) and [local export](https://www.distillabs.ai/docs/deployment/local-deployment/) before starting the authorized student run. `slm create-from-dataset --dry-run` quotes without starting; the real create returned the student ID, and status confirmed JOB_RUNNING. Existing Qwen3-0.6B config inherits documented rank64, alpha multiplier1 and four supervised epochs; RLVR remains disabled. Physical phone execution and representative standard PEFT conversion prerequisites now passed; actual trained artifact checks remain pending. No vLLM/cloud deployment was created.

### M3 ticket context — 2026-11-29

No new provider protocol or service is integrated. The existing Gemini author/reviewer receive authoritative existing local-ticket metadata; new save/update claims stay forbidden until application persistence succeeds. Local inbox receipt is distinct from actual host delivery/dispatch. File storage and operator authorization are application-owned; provider credentials remain unchanged and server-only.

### M4 shared outage context — 2026-11-29

User authorized M4 implementation. No new provider protocol or external outage service is integrated. Incident investigation/restoration is manually reported against a fictional seed in the existing local operator inbox. Gemini receives authoritative incident metadata alongside ticket context; restoration alone cannot justify guest resolution. Runtime HTTP/browser checks disable external providers and do not establish new live Gemini or voice acceptance.

### M4 AI grouping and external recovery — 2026-11-29

User authorized Gemini grouping, external outage detection/recovery and administrative automatic closure within M4, and delegated source choice. This supersedes confirmation-only administrative closure; guest-confirmed Resolved remains distinct.

- [Cloudflare public Status API](https://www.cloudflarestatus.com/api): official public, unauthenticated Statuspage-compatible v2 JSON endpoints. Use JSON polling, not HTML scraping. All-incidents includes recent resolved events; unresolved/summary alone cannot establish recovery. Investigating/identified/monitoring are unresolved. The implementation requires explicit resolved/postmortem and a valid resolved_at, never silence or a missing event.
- [Public components](https://www.cloudflarestatus.com/api/v2/components.json): live inspection verified Berlin, Germany (TXL) component `jvwstnc00sqn`. This is Cloudflare network infrastructure, not Vodafone or a residential ISP/circuit. The checked-in demo scope is explicitly fictional and keeps automatic closure disabled for this broad evidence. No Vodafone API availability or reliability claim is made.
- [Atlassian Status APIs](https://support.atlassian.com/statuspage/docs/what-are-the-different-apis-under-statuspage/): page-level consumer Status API differs from the authenticated management API. No management API or account writes are used.
- [Next.js instrumentation](https://nextjs.org/docs/app/guides/instrumentation): Node-only startup registration starts the single-process polling loop. This does not establish serverless scheduling or multi-instance support.

Existing Gemini structured REST transport is reused for classification/matching and a separate audit; no grounding/search tool or router access is added. Semantic matching/confidence remains model-based and fallible. Public transport/schema checks are distinguished from fictional-source replay and real model checks in the verification reports. No real apartment restoration is claimed.

### M4 Safari session correction — 2026-11-29

[MDN cookie guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) documents that Safari does not support the HTTP localhost exception for Secure cookies; [Set-Cookie reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) describes cookie attributes. The production demo used HTTP with a Secure session cookie. Actual Safari normal/private chat and handover verification after the correction is recorded in `verification/m4-safari-sessions.json`. Server HTTP checks that manually attach a Cookie header do not verify browser cookie acceptance.

### Distil targeted retraining — 2026-11-29

Rechecked official CLI/config references before creating dataset/run002. Used documented `dataset create --data`, `slm create-from-dataset --dry-run`, real training create and status/log/metrics reads. Frozen tests are unchanged and internal trainer evaluation remains disabled. Actual student001 export contains q_proj/v_proj rank64/alpha64 standard PEFT adapter, matching Qwen/Qwen3-0.6B, and its chat template; pinned llama.cpp conversion succeeded. Generated client sampling is temperature0.7/top_p0.8/top_k20. The local fresh comparison deliberately uses greedy decoding for both models with the identical revised prompt/template, no grammar/app override. Treat these local figures separately from platform scores and physical iPhone measurements. Export specifies no base revision; no exact original training-base revision claim is made.

### M5 native app checkpoint — 2026-11-29

Reused the pinned llama.cpp b10150 iOS XCFramework/bridge and verified student002 PEFT→GGUF adapter, without retraining. Exported Qwen non-thinking ChatML prefix matches the shared bridge for system+user single-turn classification. Swift Foundation atomic Data writes implement local snapshot publication; Network.framework reports interface state only. Actual model/adapter SHA256 verification gates readiness. Physical inference, offline state and manual UI acceptance must be recorded separately; no full-M5 sync claim follows from local persistence.

### Flooding demo guidance check — 2026-11-29

Reviewed [London Fire Brigade flood guidance](https://www.london-fire.gov.uk/safety/flooding/flooding-advice/flood-water-is-coming-into-my-home/), [UK Government flood safety](https://www.gov.uk/help-during-flood) and [Thames Water internal shutoff guidance](https://www.thameswater.co.uk/help/water-and-waste-help/how-to-turn-your-water-on-and-off) for general safe-access boundaries. These sources do not verify any apartment valve/location or authorize touching an unknown valve. The blue KITCHEN WATER fixture/location/reference is an explicitly fictional user-approved demo guide; no real-property instructions are inferred. No general mains-electricity switching instructions are added. Existing Berlin emergency112 wording is retained conditionally for immediate danger.

### Hot-water task retraining — 2026-11-29

Rechecked official Distil [configuration](https://www.distillabs.ai/docs/reference/config/) and [CLI](https://www.distillabs.ai/docs/reference/cli/) before the new structured observation task. Source topology is user-provided Kitchen/Bath2 hot-water connection only, not a verified heater/router power circuit. [Electrical Safety First flood guidance](https://www.electricalsafetyfirst.org.uk/safety-advice/home-and-people/house-maintenance/electrical-safety-after-a-flood) supports stopping for water in a fusebox/arcing/overheating. Manufacturer troubleshooting is equipment-specific; no unprovided heater manual or breaker reset sequence was adopted. Training targets observations and safe stopping, not live electrical inspection or resetting.

### Groot expressive speech — 2026-11-29

Rechecked [Gradium Voice Settings](https://docs.gradium.ai/guides/voice-settings): `temp` and `padding_bonus` are documented synthesis controls; lower padding is faster, higher padding is slower. Arbitrary numeric pitch contours and exact duration are not documented controls. The application applies its own bounded PCM resampling/gain after synthesis, coupled pitch/time changes, using existing validated reply types. This is unrelated to offline Phonon scope.

### Groot per-response semantic direction — 2026-11-29

Rechecked [Gemini structured output](https://aistudio.google.com/docs/structured-output) and [Gradium Voice Settings](https://docs.gradium.ai/guides/voice-settings). Reuse the existing server Gemini REST transport for bounded acoustic data; local schema validation is still required and does not prove the inferred emotion is correct. Gradium receives only I am Groot punctuation and documented sampling/speed controls, while application PCM processing implements the model’s bounded pitch/emphasis/gain plan. Conversation context is sent to Gemini only through the server; no new provider or voice ID is introduced.

### Hot-water natural reply trial — 2026-11-29

[Qwen3-1.7B model card](https://huggingface.co/Qwen/Qwen3-1.7B), [runtime publisher GGUF](https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF) and [Distil catalog](https://www.distillabs.ai/docs/reference/supported-models/) inspected. Qwen supports non-thinking conversational generation; this does not establish grounded appliance troubleshooting. Pinned GGUF and official Apache license recorded in native verification manifest. Distil lists Qwen3-1.7B as supported; separate authored natural-reply dataset/job submitted at user's request. Phone base trial and actual trained-model integration are distinct; see progress.

### Corrected policy/reset fixture — 2026-11-29

Rechecked [Distil configuration](https://www.distillabs.ai/docs/reference/config/) for the direct authored-reference Qwen3-0.6B run. [UCL trip-switch guidance](https://www.ucl.ac.uk/study/sites/study/files/how_to_guide_-_trip_switches.pdf) illustrates equipment-specific reset procedures and checking for obvious faults first; it does not verify the apartment equipment. The new guide's label/covered breaker/OFF→ON sequence are explicitly staged fictional facts, not manufacturer/host certification for an actual property. Previously inspected Electrical Safety First wet-electrical/overheating stop guidance remains applicable.
