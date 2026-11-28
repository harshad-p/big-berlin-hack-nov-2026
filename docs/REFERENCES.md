# Integration references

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
- M2 remains online Gradium voice with Gemini reasoning. Consult these links before implementation; they do not authorize starting M2 before the current review checkpoint.
- Phonon generates speech; it does not provide offline speech recognition or reasoning.
- User decision: do not prioritize standalone offline text-to-speech. M5 remains offline text support; revisit Phonon only if reliable offline speech recognition is added. No new Phonon milestone is planned.
