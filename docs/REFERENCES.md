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
- User authorized M2 on 2026-11-28: online Gradium voice with Gemini reasoning. M3 remains subject to the next review checkpoint.
- Phonon generates speech; it does not provide offline speech recognition or reasoning.
- User decision: do not prioritize standalone offline text-to-speech. M5 remains offline text support; revisit Phonon only if reliable offline speech recognition is added. No new Phonon milestone is planned.

### M2 implementation documentation check — 2026-11-28

Re-inspected the STT/TTS overviews and technical guides during implementation:

- [Browser WebSockets](https://docs.gradium.ai/guides/browser-websockets): server GET `/api/api-keys/token`, single-use token with expiry, browser `?token=` authentication. Documentation requires client authentication; this prototype has no real stay authentication, so voice is restricted to same-origin localhost and an existing demo session until that boundary is implemented.
- [Browser microphone recipe](https://docs.gradium.ai/guides/recipes/browser-microphone-stt): PCM mono capture; AudioWorklet recommended over deprecated ScriptProcessorNode.
- [STT WebSocket](https://docs.gradium.ai/guides/speech-to-text): setup/ready, sample-rate-specific PCM input, timestamped text segments and terminal EOS. M2 uses explicit Done speaking/EOS rather than automatic VAD turn-taking.
- [TTS REST](https://docs.gradium.ai/guides/text-to-speech-rest): finished text via POST `/api/speech/tts`, `voice_id`, WAV output and `only_audio: true`. Example English voice `Bla6SbVMczYnOhfK` is the configurable default. REST is selected because support replies are complete validated blocks.

Documentation inspection verifies the intended protocol, not account access, live provider compatibility or device audio behavior. See PROGRESS.md for the actual checks performed.
