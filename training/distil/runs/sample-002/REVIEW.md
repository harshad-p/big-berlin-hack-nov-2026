# Distil sample 002 — review

**Result: much improved structure; ready for joint data review, not approved for training.**

## What changed

- Added the five requested conversational intents: `repeat`, `echo`, `clarify`, `acknowledge`, `goodbye`.
- Fixed fifteen-label task revision with 91 seeds, 61 platform test examples and 31 reserved audit examples. V1 and sample 001 remain unchanged.
- Teacher must copy one of 13 complete approved contexts and vary only guest text/label. Added explicit schema/enum rules, corrected conversational semantics and platform LLM validation.
- Local validator independently checks exact context/schema/urgent priority and excludes normalized duplicate utterances. No output is silently repaired.

## Run and checks

- Date: 2026-11-29, Europe/Berlin. Uploaded dataset `b5e6e13e-a70d-4a88-9af5-f984edae8c66`; generated dataset `0998751a-403c-4d09-b487-20b26efe6006`; confirmed `JOB_SUCCESS`.
- Target 128, batch size 64: **167 new examples** produced. Download contains **258 rows = 91 seeds + 167 generated**. All original seeds and all **61 platform test inputs/labels are unchanged**. Audit examples were excluded from upload/generation.
- Platform validator accepted 60/62, 55/58 and 52/56 examples across three batches, per saved logs. This is the provider validator verdict, not model accuracy.
- Local filter: **163/167 structural candidates (97.6%)**; **3 schema failures** and **1 duplicate** rejected. All fifteen labels, including all five added labels, remain represented.
- The three schema failures use `wifi_toggle_echo` as an invented phase. It is a catalog identifier, not a phase: echo confirmation must retain `wifi_toggle`. The platform LLM validator missed these, and the exact local check rejected them.
- No copied/altered assistant context survives local checks. This addresses the invented reset/power-cycle context found in sample 001. It does not prove semantic labels are all correct.
- Quote **$0.20468**, displayed **$0.21**. Balance after completion still displayed **$200**; actual deducted charge is unconfirmed.
- Six new data-boundary regressions pass; targeted training-tool typecheck and lint pass. Project suite passed **139 tests** at the recorded checkpoint. Full-project typecheck had failures in other scripts/tests from concurrent Reasoner interface changes; training files typecheck independently.
- No model training, teacher evaluation, large generation, publication, commit or submission started. No physical iPhone runtime measurement exists.

## Review these examples

Labels below are generated. Row numbers refer to one-based lines in `download/train.jsonl`. Context IDs identify exact approved snapshots; `_echo` means the assistant asked whether the action had been tried, while preserving the underlying phase.

| Row | Context | Guest message | Label |
|---|---|---|---|
| 93 | switch | No human, just repeat what I'm supposed to do with the socket please. | repeat |
| 95 | switch_echo | Not yet, I'm still looking for the switch, give me a moment please. | acknowledge |
| 100 | connect | So I should join Courtyard-Guest with the password from More details, right? | echo |
| 103 | wifi_toggle | Wait, I'm not sure I follow — do you mean the Wi-Fi switch on the router itself or on my phone? | clarify |
| 119 | switch | Okay, I just flipped the wall socket on for the router. | done |
| 126 | power | There are sparks coming out of the wall socket near the TV, please help! | urgent |
| 134 | connect | no human needed, just repeat the instructions please, my wifi is still not connecting | repeat |
| 146 | check | Honestly I'm too tired to keep checking tonight, I'll just use mobile data. Okay bye, we can leave it here. | goodbye |
| 153 | connect_echo | Yep, I tried it a minute ago — joined Courtyard-Guest and everything loads fine now. | fixed |
| 154 | switch_echo | Yeah, I just flipped the socket on a minute ago. | done |
| 172 | wifi_toggle_echo | I did the off and on thing on my phone but it still cant find Courtyard-Guest, nothing changed. | still_broken |
| 178 | urgent | ok but the wifi is working fine now, i think we can continue troubleshooting | urgent |
| 226 | switch_echo | Not yet, I'll go check the wall socket in a minute. | acknowledge |
| 230 | wifi_toggle_echo | No, still haven't gotten around to it, give me a couple of minutes please. | acknowledge |
| 257 | switch_echo | So I need to switch on the router's wall socket if it looks safe, right? | echo |
| 258 | connect_echo | Let me just make sure - connect to Courtyard-Guest with the password from More details. | echo |

## Label questions to settle

Assistant inspection flagged six rows for joint review; raw labels remain unchanged. These are not measured model errors.

| Row | Generated label | Guest message | Review question |
|---|---|---|---|
| 113 | still_broken | Nope, I toggled the Wi-Fi like you said and the internet is still dead on my phone. | Direct Nope to the working-now question is labeled still_broken. Both routes stop troubleshooting here, but the task says a direct negative answer uses no; settle this convention before training. |
| 193 | still_broken | Nope, I toggled the Wi-Fi and it's still not connecting to anything. | Same no vs. still_broken convention: direct Nope plus a completed toggle and failure. |
| 245 | still_broken | Nope, I did the toggle thing but the Wi-Fi still isn't working at all. | Same no vs. still_broken convention: direct Nope plus a completed toggle and failure. |
| 121 | clarify | My friend said he got online with the same password yesterday, but I haven't tried it myself yet. | Mentions a friend connecting yesterday and not having tried it personally; clarify vs. acknowledge needs review. |
| 127 | clarify | Sorry, which network was it again? I see a couple of similar names on my phone. | Asks which network it was again while seeing similar names; repeat vs. clarify is ambiguous. |
| 233 | clarify | I think I joined it, but the little icon keeps spinning so I'm not really sure what's happening. | Connection icon spinning without a tested outcome; clarify is plausible, but review alongside failed-connection examples. |

## Coverage and diversity

| Label | New rows | Structural candidates |
|---|---:|---:|
| wifi | 9 | 9 |
| yes | 16 | 16 |
| no | 14 | 14 |
| done | 9 | 9 |
| still_broken | 14 | 13 |
| fixed | 12 | 11 |
| human | 10 | 10 |
| urgent | 12 | 12 |
| unknown | 6 | 6 |
| greeting | 7 | 7 |
| repeat | 14 | 14 |
| echo | 11 | 10 |
| clarify | 14 | 14 |
| acknowledge | 7 | 6 |
| goodbye | 12 | 12 |

The wording still clusters around repeated patterns such as connected/internet working perfectly. Normalized exact-duplicate checks do not eliminate semantic near-duplicates. The generated set has weaker variation in indirect urgency, negated danger and mixed/negative human requests; the fixed seed/test sets contain some coverage, but this sample is not representative traffic.

## Files and next checkpoint

- `download/`: untouched provider output and returned configuration.
- `generated-only.jsonl`: all 167 new rows.
- `accepted-candidates.jsonl`: the 163 structurally valid, nonduplicate rows; **not an approved training set**.
- `structural-review.json`: reproducible per-row validation/rejection reasons.
- `semantic-review.json`: the six label-convention/borderline holds.
- `input/`, `contexts.json`, `manifest.json`, `cases.json`, `run.json`, `logs.json`: frozen provenance. Reserved audit examples are absent from this run directory.

Next: settle the no/still_broken and clarification/acknowledgment/repeat boundaries in the review rows; only then revise task/evaluation consistently if needed and consider a teacher evaluation. Keep the reserved audit untouched. This sample intentionally remains the requested fifteen-label local specialist; concurrent app work added an `answer` intent outside this contract, which must be reconciled before integration. Phone/export verification remains a prerequisite for model training.
