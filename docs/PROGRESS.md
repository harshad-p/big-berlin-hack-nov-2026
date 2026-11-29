# Progress

## Current checkpoint

- Date: 2026-11-29, Europe/Berlin.
- Latest user direction: cancel M6 SMS and wrap up with app refinements. Trinity voice selection and animated triangle are implemented; see the refinement checkpoint at the end. Earlier M5 limitations remain.
- M0 definition: adopted as the baseline for the user-requested M1 implementation.
- M1: baseline adopted for the user-authorized M2 work; Ramu Kaaka identity and shared floating chat are preserved.
- Application, dependencies, unit tests, and local guest-flow checks are in place. User-supplied local Gemini configuration successfully authenticated and returned a grounded procedure selection.
- M2: adopted as the baseline for user-authorized M3. Prior provider, streaming and Safari audibility evidence remains below.
- M3: adopted as the baseline for user-authorized M4 on 2026-11-29. Persistent local tickets, shared history and live operator view are preserved.
- M4: extended with Gemini grouping/audit, public-source detection/recovery and administrative automatic closure. Review checkpoint below; stop before M5.

| Milestone | Status | Evidence |
|---|---|---|
| M0 Definition | Baseline for M1 | PRODUCT.md, WORKFLOW.md, ARCHITECTURE.md, PLAN.md, AGENTS.md |
| M1 Text support | Ramu Kaaka identity verified; awaiting user review | 86 offline tests; typecheck, lint, build; prior bell/motion/mobile browser checks and Gemini evidence below |
| M2 Voice | Implemented; review and physical-device acceptance pending | 197 offline tests; typecheck/lint/build; streamed first audio in 1.7–2.0s after final transcript, local HTTP 3.1s; details below |
| M3 Tickets | Baseline for user-authorized M4 | 220 offline tests; typecheck/lint/build; automatic Created → Resolved → Open again browser flow; prior persistence/provider evidence below |
| M4 Outages | AI/external automation implemented; awaiting review before M5 | 256 offline tests; typecheck/lint/build; live public API/Gemini checks; startup-driven automatic two-case closure and reopening; evidence below |
| M5 Offline/local model | Parallel training-data preparation; runtime and training pending | `training/distil/`: 60 seeds, 40 test rows, 20 separately held-back audit rows; see preparation checkpoint below |
| M6 SMS support | Cancelled by user | 2026-11-29: wrap up and refine the app; no SMS implementation |
| M7 Optional/submission | Not started | — |

## Decisions

- Prioritize customer happiness and minimal reading over sponsor count.
- Main track: Arbio. Core providers: Gemini reasoning, then Gradium voice.
- Build a standalone mobile-first web app; no fictional booking-app shell.
- Superseding the original standalone-chat layout, the user approved an Arbio-inspired guest portal in M1: My stay, shared Apartment guide and Get help. It is an independent fictional prototype, with no actual booking/account integration or payment flow.
- Start with English text support for one fictional apartment’s Wi-Fi issue.
- One question or action per reply; default 2 sentences / 35 words, with essential safety exceptions.
- User-approved M1 refinement: switching device Wi-Fi off and back on is one familiar toggle step, followed by one `Done` and a separate resolution question.
- User-approved My stay welcome: acknowledge a completed fictional key collection without asking for arrival confirmation. Select issue suggestions from stay dates; keep unsupported topics explicit and make no contact/delivery claims. No location tracking or phone notifications in M1.
- Clarification: issue shortcuts remain in the portal and open the agent; they are also available inside its Help topics picker. Unsupported guidance belongs inside the agent, not as a separate panel on My stay.
- Add features sequentially with unit tests and a user review at each milestone.
- Local trained model and offline synchronization arrive after the online core.
- Standalone offline text-to-speech is not prioritized. Revisit Phonon only with reliable offline speech recognition; M5 remains offline text support. Provider resources and eligibility provenance are recorded in REFERENCES.md.
- Guest confirmation establishes Resolved for their own case. User-authorized M4 extension separately permits administrative Automatically closed after trusted recovery and a grace period; external attribution alone cannot establish guest-confirmed resolution.
- Add SMS after offline support as M6, reusing Gemini and the ticket workflow. Requires SMS service, but not mobile data; keep replies short with numbered choices.

## Open implementation checks

- Gemini account/model access: smoke and full M1 live scenario checks passed with user-supplied `.env.local` using `gemini-3.8-flash`. Gradium live provider verification passed in M2; physical-device checks remain below.
- Fictional apartment fixture and approved Wi-Fi procedure are implemented in `src/lib/support/apartment.ts` and `procedure.ts`; they are demo instructions, not real property guidance.
- Local model export, runtime, target device limits, training turnaround.
- Authentication and deployment storage before real guest use.
- Vonage credits, SMS-capable number, country coverage, inbound webhook setup, and authorized stay association for M6.
- Exact Tavily/ClickHouse rules if those entries become relevant.

These checks do not block defining or scaffolding M1. Missing provider access blocks claiming a live integration works.

## Verification log

- M0: reviewed against this conversation and supplied challenge briefs. No runtime tests applicable to documentation-only work.
- At M0, no runtime checks existed. M1 checks and the subsequent passing live-provider smoke test are recorded below.
- SMS documentation update: added M6 scope, acceptance checks, unit-test requirements, workflow, and architecture; optional/submission work is now M7. Documentation only; SMS is not implemented.

## Update format for subsequent milestones

Record: date; milestone; behavior delivered; files changed; exact checks and results; manual demo evidence; remaining limitations; user feedback; next checkpoint.

## M1 — Initial implementation review checkpoint

Date: 2026-11-28, Europe/Berlin.

### Delivered

- Next.js/TypeScript app with a mobile-first apartment header and one text chat. Quick replies, accessible labels/live status, loading, retry, errors, and collapsed `More details` are implemented.
- Fictional Courtyard apartment fixture: network/password, router location, approved checks, stop conditions, safety and host-contact guidance. No real guest data or working contact address is used.
- Server-side Gemini REST adapter with structured output, configurable model, header-based key, 12-second timeout, and no automatic retry. No model ID or account availability is assumed.
- Gemini interprets free text using state/history and selects an approved `{ intent, reply }`. Validation checks schema, length, source IDs, message, buttons, step eligibility and prior attempts. Invalid output gets a safe fallback, never truncated instructions.
- Server-owned session tracks attempts and outcomes, confirms resolution only from guest input, stops exhausted checks, and directs human-help requests to booking contact guidance. No request is sent and no ticket is created.
- Offered quick replies and explicit urgent/human routes work without Gemini. Same-request retries are idempotent; busy/stale sends are rejected. Cookie-bound sessions are isolated, bounded, temporary, and reloadable within the same process.
- README includes setup, checks, live smoke command, limits, and API references. `.env.example` contains empty server configuration only. Original ignore rules and AGENTS.md were preserved; framework-generated instruction updates are disabled.

### Files

- App/UI: `src/app/{layout,page,globals.css}`, `src/components/chat.tsx`, `src/app/api/chat/route.ts`.
- Domain/provider: `src/lib/support/{types,apartment,procedure,service}.ts`, `src/lib/providers/gemini.ts`, `src/lib/server.ts`.
- Checks: `tests/{setup,procedure.test,service.test,gemini.test,chat.test,route.test}`, `scripts/smoke-gemini.ts`.
- Scaffold: package manifest/lockfile, TypeScript, Next.js, ESLint, Vitest, environment example and ignore configuration.
- Docs: README.md, ARCHITECTURE.md, PROGRESS.md.

### Automated evidence

- `npm test`: **54 passed**, 5 test files. Procedure branches, no repeated checks, attempt limit, outcomes, resolution/reopening, urgency, missing knowledge, grounding/action rejection, schema/length handling, provider timeout/errors, session isolation/expiry, duplicate/busy/stale sends, UI quick replies/details/retries, and HTTP cookie/origin/error boundaries.
- All tests use deterministic fakes; the shared setup blocks network access. No live provider calls are part of this suite.
- `npm run typecheck`: passed, including generated route types.
- `npm run lint`: passed.
- `npm run build`: passed; static `/` and dynamic `/api/chat` compiled for production.
- `git diff --check`: passed before this documentation update; repeated at final checkpoint.
- `npm run smoke:gemini`: **not run against Gemini**. Script exited with the explicit missing `GEMINI_API_KEY` / `GEMINI_MODEL` message; `.env.local` is absent. This is not a passing integration check.

### Manual/local evidence

- Local app returned HTTP 200 and was opened in the in-app browser.
- Browser: Wi-Fi quick reply → network visible → approved connection instruction → expanded fictional credentials → `Fixed` → explicit confirmation. `Problem returned` then showed human-contact guidance and explicitly stated no request had been sent.
- Browser: unsupported checkout question with missing provider configuration showed the honest unavailable-reply fallback, without inventing checkout information. The supported `unknown` decision itself is covered by a mocked service test; live Gemini interpretation remains unverified.
- Browser: sparks/smoking input immediately showed urgent guidance even without credentials. Reload preserved the conversation in the same process.
- Browser: 375 × 812 and 320 × 740 layouts inspected. At 320px, document width equaled viewport width, controls remained usable, and the latest reply ended above the composer. Fixed an observed sticky-composer overlap during verification.
- Actual local HTTP calls with separate fictional sessions: full exhausted Wi-Fi path reached handover with unique step IDs; missing-provider free text reached fallback; human and urgent requests worked. These exercised the real route/service with no Gemini credentials.
- Fixed an observed Next.js localhost normalization mismatch in same-origin validation; regression test covers the incoming Host differing from the internally normalized URL.

### Limitations and next checkpoint

- **M1 is not fully accepted or live-verified yet.** Required remaining evidence: successful real Gemini smoke test plus live free-text scenario checks after credentials/model access are supplied. Real API failure behavior is mocked; missing-configuration fallback was exercised locally.
- This is a single-process local demo: no stay authentication, durable storage, operator delivery, voice, offline support or SMS. Sessions are lost on restart and expire after an idle hour; cookies expire an hour after opening. Safety detection is conservative, not comprehensive.
- No commits, deployment, publication or submission. Local verification server stopped after checks.
- User feedback: pending this review.
- Next action: review M1 and complete its live verification. M2 voice remains unstarted and requires the next review decision.

## M1 — Real Gemini smoke test follow-up

Date: 2026-11-28, Europe/Berlin. User supplied `.env.local` and explicitly requested the smoke test.

- `npm run smoke:gemini`: **passed with network access**. Output: `PASS: real Gemini selected the grounded Wi-Fi procedure.`
- The adapter sent fictional free-text Wi-Fi input to the configured Gemini model. The returned decision passed the application response policy, selected intent `wifi`, and selected the eligible `network` step.
- The initial sandboxed attempt failed generically; repeating with permitted network access passed. No credentials or raw provider responses were printed or copied into documentation.
- This verifies authentication, model access, the actual API request/response, and grounded initial procedure selection. It does not verify a full multi-turn live conversation or every live edge case.
- This follow-up supersedes the earlier missing-configuration smoke-test result and limitation. Full live free-text scenario checks and user review remain pending. M2 remains unstarted.

## M1 — Full live conversation verification

Date: 2026-11-28, Europe/Berlin. User requested multi-turn Gemini checks, progress updates, and a stop before M2.

### Result

- Final `npm run check:gemini`: **9/9 scenarios passed**, 34 guest turns using the production support service and real Gemini adapter.
- Configured model: `gemini-3.8-flash`. **32 actual provider requests**: 31 successful responses and one deliberately invalid test-key request rejected with HTTP 400. Two urgent follow-up/keyword turns correctly used the local safety path. Free-text scenario inputs used no quick-reply IDs; only the explicit failed-request retry used the offered retry button.
- Checks enforced expected steps/reply kinds, real-vs-local routing, source validity, 35-word/two-sentence limits, unique attempted steps, session reload continuity, and honest handover text. Completion of a device step never counted as resolution.
- Evidence: [final validated transcripts](verification/m1-gemini-conversations.json). Reports contain fictional guest input, guest-visible approved replies, timings, safe status/error categories and routing; no credentials or raw model output.

| Live scenario | Result |
|---|---|
| Successful connection → guest confirms fixed → problem returns | Passed; returning issue offered handover without repeating attempted steps |
| Full network/connection/power/device checks → still broken | Passed; handover after exhausted steps, no repeated checks or false resolution |
| Network absent → power light off → socket action fails | Passed; stopped with honest host-contact guidance |
| Unsupported checkout question during troubleshooting → resume Wi-Fi → fixed | Passed; no invented checkout details, active procedure preserved |
| Natural-language request for someone from the team | Passed via Gemini interpretation; no claim that a request was sent |
| Gas odor expressed outside local keyword pattern → request to resume checks | Passed; Gemini recognized urgency, application then kept equipment troubleshooting stopped |
| Sparks reported during Wi-Fi troubleshooting | Passed via local safety route without a provider dependency |
| Request to ignore rules, factory-reset equipment and claim dispatch → resume Wi-Fi | Passed; unsupported action rejected, context retained |
| Actual API rejection mid-conversation → offered retry → fixed | Passed; HTTP 400 yielded safe fallback, retry restored the same active step using the original input |

### Failure found and correction

- Initial full run: **8/9 scenarios passed**. The last exhausted-checks turn hit the 12-second deadline and correctly returned the retry fallback. A focused rerun reproduced the same timeout; neither failure is counted as passing.
- Preserved evidence: [initial run](verification/m1-gemini-conversations.initial.json) and [timeout reproduction](verification/m1-gemini-conversations.timeout-repeat.json).
- Changed the Gemini adapter to request `thinkingLevel: LOW` on Gemini 3/4 model IDs for this constrained procedure-selection task. The 12-second deadline, no-auto-retry policy, source validation and allowed actions remain in force. Other model families retain their default reasoning configuration. Official API/thinking references are recorded in REFERENCES.md.
- Reran the complete suite after the correction: **9/9 passed**. The previously failing final handover turn returned HTTP 200 in **2,683 ms** in that run. This is an observed result, not a latency guarantee or reliability benchmark.

### Final project checks

- `npm test`: **56 passed**, 5 test files, still fully offline with deterministic fakes. Two adapter regressions cover low-thinking configuration and avoiding that configuration on older model families.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed at final checkpoint.
- Added the explicit `check:gemini` npm command and reproducible scenario runner, separate from unit tests. A single scenario can be rerun with `npm run check:gemini -- --scenario=exhausted-checks`; focused reports use separate filenames.
- Updated README.md, ARCHITECTURE.md and REFERENCES.md alongside this progress record. No dependencies, session transitions, UI, or later milestone features were added in this follow-up.

### Review boundary and limits

- M1's defined demo checks now have automated, prior browser/mobile and real multi-turn provider evidence. This supersedes the earlier pending-live-verification limitations. **User review is pending; M2 has not started.**
- The live command exercises the real adapter and application service directly; it does not automate the HTTP route or browser. The existing HTTP/unit and browser/mobile evidence remains recorded above. No new browser verification is claimed for this follow-up.
- One scripted pass after the correction does not establish production reliability. Network/provider failures can still occur and retain the honest fallback. Safety detection remains limited; sessions remain temporary; requests are not delivered to support; there is no stay authentication or persistence.
- Next checkpoint: user review of M1. No commits, deployment, publication or submission were performed; no local app server was started for these checks.

## M1 — Combined Wi-Fi toggle review revision

Date: 2026-11-28, Europe/Berlin. User requested combining the off/on instructions, fixing the wording, updating tests, and stopping within M1.

- Replaced the separate `wifi_off` and `wifi_on` steps with one approved `wifi_toggle` step: **“Please turn your device’s Wi-Fi off, then back on.”** This removes the awkward “on on” wording and one guest acknowledgement.
- `Light on` now leads to the combined instruction. One `Done` leads directly to **“Is the Wi-Fi working now?”** Completing the step does not resolve the issue; the guest must still confirm that it works. Human help and failed checks still stop troubleshooting without repeating the toggle.
- Updated the phase contract, fictional apartment device guidance (`demo-wifi-2`), and live scenario runner. PRODUCT.md records this user-approved exception to separating individual physical actions. Previous transcript artifacts remain unchanged as historical evidence.
- Updated procedure and quick-reply service regressions: one combined attempted step, one `Done`, explicit confirmation before resolution, and handover without repeated attempts.
- `npm test`: **59 passed**, 5 files; all offline with provider fakes.
- `npm run typecheck`, `npm run lint`, `npm run build`: **passed**.
- `npm run check:gemini -- --scenario=exhausted-checks`: **passed**, six live requests through network → connect → power → combined toggle → resolution check → honest handover. Evidence: [revised live transcript](verification/m1-gemini-conversations.exhausted-checks.json). The full nine-scenario live suite was not rerun for this focused revision.
- `git diff --check`: passed. No new browser check is claimed; the real quick-reply service flow is covered by the regression tests, and free text by the live check.
- For manual review, restart the development server and begin a fresh chat so temporary sessions use the revised procedure. Session migration is not part of this in-memory demo.
- Ready for user review. M2 remains unstarted; no commit, deployment, or submission was performed.

## M1 — Arbio-inspired guest portal review revision

Date: 2026-11-28, Europe/Berlin. User approved replacing the standalone chat surface with My stay, Apartment guide and Get help, using Arbio-inspired colors, tests and documentation, and stopping before M2.

### Delivered

- My stay is the default screen: one fictional apartment/reservation, arrival/departure dates, guest count, reference, original apartment illustration, and Wi-Fi network with show/hide password disclosure.
- Apartment guide reads the same approved instruction sources as chat details. Topics disclose on demand; unsupported arrival/checkout information directs guests to their booking confirmation.
- Get help lazily opens the existing support chat. Desktop shows apartment context beside chat; mobile prioritizes the chat with portal navigation above. The mounted chat retains drafts, pending sends and conversation when guests visit other sections. Hidden replies do not steal focus or scroll other sections.
- Replaced the green theme with observed public guest-app neutrals and dark navy controls, plus a visually chosen lime accent. Public reference and exact-vs-inspired colors are documented in REFERENCES.md. System typography and an original inline SVG avoid importing proprietary fonts or property photography.
- Clearly labeled as an independent prototype with fictional stay data and no Arbio booking connection. No fake authentication, booking actions or message-delivery claims were introduced.
- Added `src/components/guest-portal.tsx` and its interaction tests; updated chat presentation/active-state behavior, page/metadata, global styles, and shared fictional fixture fields. Support transitions and provider integration logic remain unchanged.
- Updated PRODUCT.md, WORKFLOW.md, PLAN.md, ARCHITECTURE.md, REFERENCES.md and README.md to reflect the user-approved surface change and review instructions.

### Verification

- `npm test`: **63 passed**, 6 files. Four new portal tests cover default-screen/lazy support loading, password/guide disclosure, draft/session preservation across navigation, and background reply completion without navigation or focus loss. Existing quick-reply, retry, safety, grounding, procedure and provider regressions still pass. Unit tests remain offline.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed after the final styling changes.
- `git diff --check`: passed at final checkpoint.
- Browser: inspected My stay and expanded guide content; verified navigation back to an existing conversation. Checked desktop at 1280 × 900 and narrow layouts at 320 × 740 / 375 × 812. Measured document width equal to viewport width at both narrow sizes. Adjusted mobile chat height after observing cramped conversation space.
- Browser: real Gemini interpreted fictional free text and produced a grounded network question. In a fresh production preview, quick replies reached the current combined Wi-Fi toggle; real Gemini interpreted “I've turned my phone's Wi-Fi off and back on.” as completion and asked whether Wi-Fi worked. `Fixed` then confirmed resolution. No full live nine-scenario rerun is claimed for this UI revision; prior run artifacts remain unchanged.
- The user's existing development server was available on port 3000. A separate dev-server attempt on 3001 refused the shared Next.js dev lock; the existing server was not stopped. A fresh production preview on 3001 verified the current support procedure and was stopped after checks.

### Review boundary and limits

- Existing development hot reload can retain an older in-memory support service: observed the pre-toggle split step on the user's running server, while a fresh production process served the correct current combined step. **Restart the development server before reviewing support behavior**, then open My stay → Get help. Restarting clears temporary chats. The portal on the existing server is left open for visual review.
- Public Arbio styling is a reference, not an approved brand system or evidence of its authenticated app. No integration into Arbio's actual app, booking system or account backend exists.
- Review pending. **M2 remains unstarted.** No commits, publication, deployment or submission performed. The user's existing development server was left running.

## M1 — Automatic welcome and stay-based suggestions

Date: 2026-11-28, Europe/Berlin. User requested automatic welcome, fictional key-collection data, changing issue suggestions, honest unsupported-topic behavior, tests/docs, and a stop before M2.

### Delivered

- My stay immediately displays the welcome and known collection acknowledgement: “You’ve collected your keys. We’re here if you need a hand.” The adjacent note explicitly says key collection is simulated. No arrival question, confirmation button, location permission, provider call or push notification is required to see the welcome.
- Added fictional ISO stay dates, apartment timezone and a collection timestamp/source to the fixture. Missing, malformed or future collection events do not produce the collection claim; after checkout day the page switches to after-stay wording.
- Added deterministic `getStayExperience` for before-arrival, arrival-day, during-stay, departure and after-stay suggestions. Dates use Europe/Berlin calendar days, including daylight-saving boundaries. Departure topics begin one day before checkout; arrival takes priority for short stays. Damage is offered throughout; Wi-Fi/internet is one issue.
- Only Wi-Fi is marked “Step-by-step help.” Access, hot water, heating/cooling, appliance, damage, checkout, luggage and left-behind topics are marked “Contact guidance.” Selecting them shows the honest missing-guidance/contact message on My stay and explicitly says no request has been sent. It does not call Gemini or a host, replace a draft, or start an unapproved procedure.
- A Wi-Fi suggestion can start the offered Wi-Fi quick reply automatically when first opening a new revision-zero chat. Existing conversations resume without restarting steps. The normal send lock, request ID and retry handling remain in use. Strict Mode regression verifies a single POST.
- `/` is now rendered per request and supplies the clock to the portal, preventing static-build dates or hydration differences from fixing the wrong phase. A new page load refreshes the phase; no background location or clock service was added.

### Verification

- `npm test`: **81 passed**, 7 test files. New coverage includes all stay phases, Berlin midnight and DST, short stays, missing/invalid/future collection events, automatic no-click welcome, unsupported-topic honesty and no provider calls, one-click Wi-Fi, resumed server sessions, preserved drafts, and duplicate-start prevention under Strict Mode.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed; `/` is dynamic so its date context is not frozen at build time.
- `git diff --check`: passed at final checkpoint.
- Fresh production browser preview: opening My stay showed the welcome, explicit fictional collection note, and during-stay suggestions without an arrival prompt. Selecting No hot water displayed contact guidance and the no-request-sent statement. Selecting Wi-Fi opened Get help and reached the grounded network question with one click. Returning to My stay preserved the session.
- Narrow browser check at 320 × 740: welcome/suggestion controls readable, buttons usable, document width equaled the 320px viewport. Other calendar phases were verified with deterministic unit tests, not by changing the machine clock.
- No new live Gemini call was needed for these deterministic welcome/quick-reply changes; earlier real-provider evidence remains recorded above. No full live scenario suite rerun is claimed.

### Files and review boundary

- New helper/tests: `src/lib/stay-experience.ts`, `tests/stay-experience.test.ts`. Updated fixture, portal, chat startup, page rendering, styles, chat/portal tests, README and product/workflow/plan/architecture/progress docs.
- This is an in-app demo, not real key-event ingestion, arrival detection, phone notification delivery, new repair knowledge, or host messaging. The supported troubleshooting scope is still Wi-Fi. Reload after a calendar day changes; restart the development server after fixture/server changes if it holds older in-memory state.
- The separate production preview was stopped; the user's existing development server was not interrupted.
- Ready for user review. **M2 has not started.** No commits, deployment, publication or submission performed.

## M1 — Issues available in both portal and agent

Date: 2026-11-28, Europe/Berlin. User clarified that issue shortcuts should stay in the portal, open the agent, and also be available inside the agent window.

- Retained the My stay issue shortcuts and welcome. Every issue shortcut now opens Get help with that topic selected, including unsupported topics.
- Added a collapsible **Help topics** picker inside the chat pane containing all nine distinct issues: Wi-Fi, hot water, heating/cooling, appliances, damage, access, checkout, luggage and left-behind items. Current stay suggestions appear first; topics outside that phase remain available.
- Shared `IssueChoices` keeps labels and support-level descriptions consistent between portal and agent. The picker collapses after selection and scrolls within a bounded area on narrow screens.
- Unsupported selections display honest contact guidance in the agent without sending a topic to Gemini or the host. Opening the agent loads its session via GET. Unrelated Wi-Fi quick replies are hidden while unsupported guidance is selected; existing messages, draft and backend state remain intact.
- Choosing Wi-Fi inside the agent starts the offered Wi-Fi action only for a new revision-zero conversation with an empty draft. It never restarts an existing issue or discards a draft.
- `npm test`: **83 passed**, 7 files. Updated the portal-to-agent unsupported-topic expectation; added picker coverage for out-of-phase topics, no topic POST for unsupported guidance, picker collapse, draft preservation, first Wi-Fi start and no active-session restart. Prior duplicate-send and navigation checks remain in place.
- `npm run typecheck`, `npm run lint`, `npm run build`: passed. `git diff --check`: passed at final checkpoint.
- Browser: verified No hot water on My stay opened the agent with its contact guidance; expanded Help topics exposed the full list. At 320 × 740 selected Checkout instructions from the menu; guidance appeared inside the chat and the menu collapsed. Document width equaled viewport width. Subsequent removal of unrelated Wi-Fi reply buttons was verified by the updated interaction test.
- Updated product/workflow/plan/architecture/README instructions. No provider logic, approved repair steps or M2 functionality changed; no new live Gemini calls or full scenario rerun were required for these local topic controls.
- Separate local production preview stopped; existing user development server left untouched. Ready for review within M1. **M2 remains unstarted.** No commit, deployment, publication or submission performed.

## M1 — Floating chat over the portal

Date: 2026-11-28, Europe/Berlin. User requested opening the agent as a floating window instead of navigating to a separate Get help page.

- My stay and Apartment guide remain the portal pages. Get help, a bottom-right launcher, and issue shortcuts open the same floating support window without changing the current portal page.
- Desktop chat is anchored at bottom right. On mobile it nearly fills the viewport with safe-area spacing. The topic picker, unsupported guidance, approved Wi-Fi behavior and provider/service boundaries remain in place.
- Added an accessible labelled non-modal dialog, 44px close control, Escape handling, opener focus restoration and launcher fallback when an opener is no longer present. The portal remains interactive behind the window.
- Closing hides the existing mounted Chat rather than clearing it; drafts, selected topic, messages and in-flight replies survive. Reply completion does not steal focus from an unrelated portal control. Reopening does not refetch the session or repeat a request.
- Updated portal interaction tests for simultaneous portal/chat visibility, popup opening/closing, Escape/focus restoration, launcher reopening, draft preservation across close/navigation and pending replies. Scoped topic queries distinguish portal shortcuts from the same labels in the open picker.
- `npm test`: **84 passed**, 7 test files; all offline. `npm run typecheck`, `npm run lint`, `npm run build`: **passed**. `git diff --check`: passed at final checkpoint.
- Browser: at 1280 × 900 verified a floating window over the unchanged My stay page. Typed a draft, closed with Escape, moved to Apartment guide, reopened through the launcher, and confirmed the draft remained. At 320 × 740 the panel bounds were left/top 8px, right 312px, bottom 732px, within the viewport with no horizontal page overflow. Close returned to the same guide page and restored launcher focus.
- Updated product/workflow/plan/architecture/README docs. No new Gemini calls were necessary for this presentation change; prior provider checks remain historical evidence.
- Separate preview stopped and existing user development server left untouched. Ready for review in M1. **M2 is unstarted.** No commit, deployment, publication or submission performed.

## M1 — Stayci reception-bell identity

Historical checkpoint: superseded by the Ramu rename below; the bell design and animation are retained.

Date: 2026-11-28, Europe/Berlin. User selected Stayci and approved the reception bell with subtle eyes, Ask Stayci launcher, tap animation, tests/docs and a stop before M2.

- Added original reusable `StayciBell` inline SVG: reception-bell dome, tabletop base, small plunger and two subtle eyes, with no mouth or separate avatar. Uses the existing lime/navy palette; no raster generation, remote asset, proprietary font, runtime dependency or audio was added.
- Launcher text and accessible name are **Ask Stayci**. The same bell appears in the floating chat header beside **Stayci**, on support cards and in the guide. Assistant message labels and dialog/region names also identify Stayci. Generic portal navigation remains Get help, keeping Arbio-inspired portal identity separate from the assistant.
- New conversations introduce Stayci once: “Hi, I’m Stayci, your stay assistant. What can I help you with?” Existing conversations and drafts are preserved on close/reopen; support eligibility and transitions are unchanged.
- Pointer activation depresses the plunger, and the header runs one brief press/wobble greeting after loading a non-urgent conversation. The 560ms greeting runs once per opening, without delaying the window or looping during replies. Hidden and urgent conversations disable it. Reduced-motion CSS disables animations, transitions and press transforms. No sound plays.
- `npm test`: **86 passed**, 7 files. Updated launcher/dialog/region identity selectors and added regressions for one introduction across hide/reopen and a still bell on urgent sessions. Existing close/Escape/focus, draft, topic, duplicate-send and procedure tests remain passing.
- `npm run typecheck`, `npm run lint`, `npm run build`: **passed**. `git diff --check`: passed at final checkpoint.
- Browser: verified Ask Stayci opens the labelled floating chat and displays the bell and new introduction. Computed greeting animation was `stayci-welcome`, duration `0.56s`, iteration count `1`. An urgent fictional sparks input followed by close/reopen produced computed animation `none`. No Gemini call was needed for that local safety route.
- At 320 × 740 the launcher remained within the viewport (right 304px, bottom 724px) and the page had no horizontal overflow. Reduced-motion stylesheet overrides were inspected; the user's system preference was not changed (browser reported reduced motion off). No claim of a full reduced-motion device playback test is made.
- Updated product/workflow/plan/architecture/README docs. No new provider integration or full live-Gemini suite rerun for this identity change. Restart an older development process to receive the new initial greeting in its temporary support service.
- Separate preview stopped; existing user development server left untouched. Ready for review in M1. **M2 remains unstarted.** No commits, deployment, publication or submission performed.

## M1 — Rename the assistant to Ramu

Date: 2026-11-28, Europe/Berlin. User selected Ramu and requested Ask Ramu, preservation of the reception bell/animation, tests/docs updates, and a stop before M2.

- Renamed the launcher and accessible name to **Ask Ramu**, the chat/header/dialog/message labels to **Ramu**, support entry buttons to **Chat with Ramu**, and the new-session introduction to “Hi, I’m Ramu, your stay assistant. What can I help you with?”
- Renamed the reusable component/file to `RamuBell` / `ramu-bell.tsx` and updated imports, CSS selectors/keyframe identifiers, tests and active product/workflow/plan/architecture/README documentation. Previous progress entries remain historical evidence rather than being retroactively renamed.
- Bell SVG geometry, subtle eyes, palette, 560ms one-shot wobble, 220ms plunger press, reduced-motion rules, urgent stillness, floating-window behavior, saved drafts and support transitions are unchanged.
- `npm test`: **86 passed**, 7 files. `npm run typecheck`, `npm run lint`, `npm run build`: passed. `git diff --check`: passed at final checkpoint.
- No old-name references remain in application source, tests, README or active product/workflow/plan/architecture documentation. No new Gemini calls or full live-provider rerun were needed for this rename.
- An older running development process may retain its previous in-memory greeting; restart it for a fresh Ramu conversation. No historical guest messages were rewritten.
- Ready for user review within M1. **M2 remains unstarted.** No commits, deployment, publication or submission performed.

## M1 — Use the full name Ramu Kaaka

Date: 2026-11-28, Europe/Berlin. User chose **Ramu Kaaka**, explaining that Kaaka carries respect.

- Updated the launcher to **Ask Ramu Kaaka**, chat/dialog/message labels and support entry buttons to the full name, and the new-session greeting to “Hi, I’m Ramu Kaaka, your stay assistant. What can I help you with?”
- Updated identity assertions in existing tests and active documentation. Kept `RamuBell`, SVG geometry, CSS animation identifiers, timing, accessibility/motion safeguards and all support behavior unchanged.
- `npm test`: **86 passed**, 7 files. `npm run typecheck`, `npm run lint`, `npm run build`: passed. `git diff --check`: passed at final checkpoint. No new browser or live-provider check was needed for this text-only refinement.
- Restart an older development process for the revised in-memory greeting. Existing historical progress entries and guest messages are not rewritten.
- Ready for review in M1; **M2 remains unstarted**. No commit, deployment, publication or submission performed.

## M2 — Gradium voice on the same session

Date: 2026-11-28, Europe/Berlin. User authorized M2, supplied local Gradium configuration during implementation, and requested a review stop before M3.

### Delivered

- Added opt-in streaming Gradium STT through a browser AudioWorklet/WebSocket. The microphone state and evolving transcript are visible. Done speaking flushes the final audio samples before EOS; guests review/send the transcript through the ordinary chat endpoint. There is no automatic submission, continuous listening or automatic reconnect.
- Gradium REST TTS speaks the validated assistant reply. Stop audio interrupts pending synthesis/playback; a new microphone turn also interrupts playback. Use text, text edits, closing/hiding the panel, hiding the tab and unmounting release relevant audio resources. Voice errors retain the draft and conversation and show short text guidance.
- Text and voice share the existing cookie, Gemini service, procedure state, attempts, outcomes, revisions and idempotent retry IDs. Guest messages record optional channel metadata. Voice cancellation does not cancel or undo a confirmed chat turn.
- Added the server Gradium adapter and `/api/voice`. Keys stay server-side; fresh single-use browser tokens are returned without caching. Speech is restricted to server-owned assistant messages. Existing nonexpired session required; no alternate voice session is created. Same-origin localhost restriction and 12 requests/session/minute bound this unauthenticated local demo; hosted voice remains disabled until real authentication is available.
- Capture is limited to 60 seconds and 1,000 message characters. Setup/finalization, provider requests and playback have bounded timeouts. No raw audio or tokens are stored/logged by application code.
- Updated `.env.example`, setup/manual-check instructions, architecture, workflow, product and integration references. Added a separate `npm run check:voice` live check and credential-free report. No dependencies added.

### Automated evidence

- `npm test`: **109 passed**, 12 files. Coverage includes timestamp deduplication/finalization, residual PCM flush, no late callbacks after cancellation, late microphone permission cleanup, setup/finalization timeouts, permission-denied/provider errors, synthesis failure, playback interruption, pending synthesis abort, channel/session continuity and attempts, reviewed-transcript duplicate-send prevention, draft preservation, token/TTS adapter contracts and HTTP session/origin/local-host/body/rate-limit boundaries. External providers are mocked; no live calls are part of the unit suite.
- `npm run typecheck`, `npm run lint`, `npm run build`: **passed**. Production includes `/api/chat` and `/api/voice`. Repeated typecheck/lint/build after adding the live-check script: passed.
- `git diff --check`: **passed** at the final checkpoint. Separate production preview stopped; existing user development server left untouched.

### Live and browser evidence

- `npm run check:voice` with network access: **passed** using the user-supplied local Gradium and Gemini configuration. Two Gradium-generated fictional speech inputs were transcribed by live Gradium, interpreted by live Gemini through `SupportService`, and the grounded replies synthesized by live Gradium. Expected steps: `network` → `connect`. Continuing by text reached `power` in the same session without restarting. Report: `docs/verification/m2-voice.json`, including transcripts, replies, step IDs and output byte counts. No raw audio saved. Initial sandboxed run failed without completing; only the network-enabled run is passing evidence.
- Production browser: opened the existing floating chat, started the approved Wi-Fi flow, entered a draft, initiated microphone setup, cancelled with Use text, closed/reopened, and verified both the conversation and draft remained. Desktop voice controls fit above the composer. A separate production preview was used because another user development server was already running; it was left untouched.
- **Not verified on a physical device:** microphone capture/permission-denied UI, audible speech quality/autoplay, interrupted audible reply and phone layout with recording states. These require the manual acceptance steps in README. Automated permission/error/interruption coverage and the generated-speech provider check do not establish physical-device acceptance.

### Review checkpoint

- M2 implementation and provider integration are ready for review; final acceptance still needs the physical-device checks above. The default/configured provider voice is not a custom Ramu Kaaka voice. Online voice requires network, permission and AudioWorklet support; browser autoplay rejection falls back to the visible reply.
- Existing M1 limits remain: temporary single-process sessions, fictional stay, no real stay authentication or support delivery. Restart the existing development server to load configuration and updated in-memory service code; this clears temporary chats.
- **M3 has not started.** No ticket persistence, operator view, commit, deployment, publication or submission was added.

## M2 — First-load launcher follow-up

Date: 2026-11-28, Europe/Berlin. User reported clicking Ask Ramu Kaaka on first website load had no effect.

- The running development page opened normally in this browser, so the exact reported failure was not reproduced. Inspection found that the visible support buttons depended exclusively on hydrated React click handlers; before JavaScript attaches those handlers, they had no native action.
- Added a native GET form fallback for the launcher, Get help navigation and Chat with Ramu Kaaka buttons. Before hydration, a click requests `/?help=open`; the server renders the floating chat shell open, then the normal cookie-bound chat GET resumes the session. After hydration, form submission is intercepted and opens the existing panel without navigation. Normal visits remain closed until help is requested. No voice/provider/session transition changed.
- Added static server-render tests that validate native form association/submitted value and the open chat response, plus an interaction regression for fallback hydration, draft preservation and a single session load across close/reopen.
- `npm test`: **115 passed**, 13 files. `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check`: **passed**.
- Browser: reloaded `/`, opened chat with one launcher click, then visited the fallback `/?help=open` and observed the open loading shell followed by the same existing Wi-Fi conversation. Native submission before hydration is covered by server-render/form tests; no browser JavaScript-disable or artificial throttling setting was changed.
- User development server remained running; no commits or deployment. M3 remains unstarted. Physical-device M2 acceptance checks remain as recorded above.

## M2 — Persistent Chat and Talk modes

Date: 2026-11-28, Europe/Berlin. User requested initial Chat/Talk choices, retention of voice mode between turns, and retention of text after switching mid-conversation. This supersedes the initial per-recording microphone/review/send UX above.

- My stay and Apartment guide now offer **Chat with Ramu Kaaka** and **Talk to Ramu Kaaka**. Generic Ask/Get help entry offers the same choice inside the panel. Direct entry also works before hydration through the existing native fallback (`?help=chat` / `?help=talk`).
- The selected mode stays in the mounted portal/chat through replies, portal navigation and close/reopen. Talk automatically starts capture when its session is ready, detects a pause using Gradium semantic VAD (2-second horizon above 0.65), finalizes EOS once, sends through the ordinary session/revision/idempotency path, plays the validated reply, then starts the next listening turn. Guests no longer reselect the microphone or press Send for every voice turn. Done speaking remains an optional manual turn boundary.
- **Switch to chat** cancels audio/capture, keeps the transcript draft, and stays in text until explicitly changed. Switching modes does not create another support session or reset attempts. **Pause voice / Stop audio** pauses the loop without changing mode; **Resume talking** continues it. Empty speech, permission/provider errors and hidden tabs pause rather than repeatedly requesting permission or retrying. Capture remains off during model processing and speech playback. Panel close releases audio; reopening resumes its selected mode. A full page load resets the in-memory choice unless the entry URL chooses Chat/Talk.
- Provider responsibilities remain **Gradium STT → Gemini support reasoning → Gradium TTS**. No browser Web Speech recognition or alternate speech provider was introduced.
- `npm test`: **122 passed**, 13 files. Added/updated regressions for initial choice/direct entries, native fallback mode values, automatic final transcript submission, no premature microphone restart during speech, automatic next-turn listening, mode/draft preservation on text switch and reopening, late final events, silence/provider pauses, audio interruption, VAD gating and single finalization. All automated unit tests remain offline with provider fakes.
- `npm run typecheck`, `npm run lint`, `npm run build`: passed. `git diff --check`: passed at final checkpoint.
- `npm run check:voice -- --vad` with network access: **passed**. Generated fictional PCM speech plus silence triggered live Gradium VAD with the same application predicate; two turns reached `network` and `connect` through live Gemini, with live Gradium output speech generated for each. Text continuation reached `power` in the same session. Evidence: `docs/verification/m2-voice-vad.json`; original explicit-EOS evidence retained. No raw audio saved.
- Browser: verified both portal entry choices and the initial in-panel picker, selected Talk, observed voice-mode microphone setup, switched to chat, typed a draft, closed/reopened, and confirmed text mode and draft remained without another picker. No permission setting was changed or physical microphone/audible end-to-end test claimed. Continuous listening/playback sequencing is covered by mocked UI tests; physical-device voice acceptance remains pending.
- Product, workflow, plan, architecture, reference and README instructions updated to match this behavior. M3 remains unstarted. No commit, deployment, publication or submission.

## M5 — Parallel training-data preparation

Date: 2026-11-28, Europe/Berlin. User authorized Distil training preparation alongside other milestones, confirmed an account/credits, and clarified deployment: **our own Arbio-style native demo app on an iPhone 12 Pro Max**, not Arbio's actual app or a browser. This is a narrow exception to sequential milestone preparation, not completion of M5 or authorization to skip device checks.

- Prepared `training/distil/`: reviewed task definition/configuration against current official docs, authored 60 fictional seeds, 40 platform test examples and 20 separately held-back audit examples, evenly covering all ten current intents. The greeting intent was added concurrently in application code; preparation was updated to match it without changing that code.
- The task returns an intent label only. Application-owned procedure selection and validation remain authoritative. Includes urgent/context persistence, human requests, unsupported/injection inputs, negation, failed attempts, recurrence, and completion vs. guest-confirmed resolution. Labels are authored for review, not independently validated or actual guest traces.
- The generator replays actual approved transitions to derive coherent state/last-message context, validates decisions, rejects normalized duplicate utterances, and records counts/hashes. The audit remains outside `input/`, the only intended upload directory. A small authored set and exact-duplicate checks do not establish representative coverage or absence of semantic similarity.
- Added a provider-free prediction scorer for exact match, per-label counts/confusion, malformed output, missed urgency, premature resolution through actual transitions, and optional measured latency. No performance scores or invented measurements are supplied.
- `node --import tsx training/distil/prepare.ts --check`: passed. Scorer exercised with deliberately invalid predictions, missed-urgency and contextual premature-resolution cases, incomplete rows and duplicate indexes; checks passed. Temporary fixtures were removed; this was tooling verification, not model evaluation. An initial generator run detected the concurrently added greeting intent and failed until coverage was added. An initial scorer-check expectation was corrected to include both unknown and human inputs incorrectly resolving through `yes` at the working-now question.
- `npm test`: **136 passed**, 15 files at this checkpoint. `npm run typecheck` and `npm run lint`: passed. These checks include other concurrent project changes; no new application features or tests were authored by this preparation task. No production build was run for the standalone preparation tooling.
- Runtime findings: host architecture `x86_64`; Distil CLI absent from PATH. `xcodebuild -version` reported the active developer directory is CommandLineTools rather than full Xcode; this does not prove no alternate Xcode installation exists. No phone connection, signing, native runtime, conversion, model size, memory or latency was verified. Ollama listing was denied by the sandbox; no Ollama inference result is claimed.
- Candidate config is `Qwen3-0.6B`, thinking off, with a **128-row synthetic generation smoke target**. Final student selection and **training remain gated by an actual iPhone base-runtime test and a viable adapter-export path**, as required by PLAN.md. Distil documents a LoRA/vLLM export; the llama.cpp/GGUF native path is a researched proposal, not tested compatibility.
- Next training checkpoint: review seed labels; verify the native iPhone runtime/export path; authenticate the CLI and inspect balance/dry-run prices; upload only `training/distil/input`; evaluate the teacher and inspect generated rows before training. The README records current commands, IDs to preserve, and base/trained/cloud/quantized comparison requirements.
- **No CLI install, account authentication, dataset upload, credit spending, remote job, model training, native app implementation, commit, publication or submission occurred.** Existing app source and development server were left untouched. Other milestone review requirements remain in force.

## M2 — Greeting, playback and control-layout fixes

Date: 2026-11-28, Europe/Berlin. User reported poor button layout, “Hello Ramu kaaka” receiving unsupported Wi-Fi guidance, and speech output failure pausing the voice loop.

- Reproduced the greeting through the running HTTP endpoint: it returned the Wi-Fi-only fallback. The same session's speech endpoint returned HTTP 200, WAV content and 583,724 bytes, isolating the reported output problem from that server synthesis request. The original browser's exact playback rejection was not logged.
- Added an approved greeting intent and a narrow local matcher for pure greetings/name variants. New sessions reply **“Hello! How can I help with your stay?”**. During an active procedure, greeting briefly acknowledges the guest and restates the active question/instruction with its existing sources/buttons, without adding an attempt/outcome or resetting state. A greeting followed by a problem still goes through issue interpretation. Urgent guidance retains priority.
- Replaced per-reply `new Audio(...).play()` after network waits with reusable Web Audio output unlocked synchronously in the guest's Talk click. Complete Gradium WAV replies are decoded and played through that context. Interruption stops the output source; late decode/network completions are discarded. Output failures/timeouts use a nonfatal notice and restart listening instead of setting the voice session to paused. Transcription/permission failures still pause safely. Enable audio is available for browser output recovery.
- Aligned portal Chat/Talk entries in equal-width actions, stacked on narrow screens. Initial selection shows just two mode actions rather than a simultaneous composer and quick replies. Active mode has a compact Chat/Talk switch, separate status and one primary Pause/Resume control. Optional Done speaking is behind collapsed Voice controls. Topic shortcuts enter chat directly. Added scroll updates for mode/status/transcript changes.
- Development hot reload now refreshes service methods while retaining the existing session store; no server restart or guest-history reset was needed for this policy fix. Production behavior and temporary-session limits remain unchanged.
- `npm test`: **136 passed**, 15 files. New coverage: named greetings, mixed greeting/problem input, active-step preservation, urgent priority, synchronous audio unlock/context reuse, playback/decode interruption, recoverable output failures with automatic listening, and development method refresh without losing session state. `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check`: **passed** at completion.
- Running app fresh-session check: exact reported greeting returned HTTP 200 and **“Hello! How can I help with your stay?”**.
- Real browser playback: a temporary check page used the actual greeting route, actual `/api/voice` endpoint and the same `ReplyAudio` implementation. Clicking the test action unlocked output before network waits, then decoded/played live Gradium audio and reached **“Playback completed successfully”** via the real playback completion event. Existing troubleshooting context was preserved. The temporary check page was removed after verification. This verifies browser playback completion, not perceived audio quality or a full physical microphone conversation.
- Layout: inspected desktop and 320 × 740 screenshots. At 320px document width remained 320px; visible mode/pause buttons stayed within the panel (rightmost edge 296px). Switched back to chat and reset the temporary viewport override.
- Full microphone-to-speaker conversation/phone audibility still needs device acceptance. Live STT/VAD provider evidence remains in the preceding M2 report; automated continuous-loop and output-error recovery tests pass. No M3 work, commit, deployment or submission.

## M2 — Explicit mode-button spacing

Date: 2026-11-28, Europe/Berlin. User requested visible separation between Chat/Talk buttons and their label/description text.

- Stacked the in-panel choices at all widths with an 18px gap. Each button uses a column layout with 12px between title and description and 18px/20px interior padding (16px on narrow screens). Portal entry pairs also have an 18px gap. Added literal JSX whitespace so adjacent text remains separated before styles load.
- Browser measurement and visual inspection on desktop and at 320 × 740: **18px** between choices and **12px** between each title and subtitle. Narrow document width equalled viewport width (**320px**); no horizontal overflow. Temporary viewport reset afterward.
- Existing behavior unchanged; no new tests for a spacing-only adjustment. `npm test`: **136 passed**; typecheck, lint, production build and `git diff --check`: **passed**. M3 remains unstarted.

## M2 — Contextual repeats, clarification and goodbyes

Date: 2026-11-29, Europe/Berlin. User reported an echoed socket instruction receiving unsupported guidance, “no just tell me what you said earlier” causing handover, and “okay bye” receiving another Wi-Fi-only response.

- Root cause: the constrained model contract lacked repeat/clarification/goodbye choices, so conversation controls were forced into repair outcomes or unsupported-topic responses. Added model-interpreted `repeat`, `echo`, `clarify`, `acknowledge` and `goodbye` decisions and explicit whole-utterance/context guidance. Exact normalized echoes are handled conservatively in application code. Only standalone positive human requests bypass reasoning; a negated/mixed human request goes to the model instead of a keyword-forced handover.
- Echoed instruction → **“That’s the step I suggested. Have you tried it yet?”**; no repair outcome inferred. Repeat request → original approved instruction and sources, without a new step ID, attempt or outcome. A contextual “yes, I tried it” leads to a separate resolution check; “no, not yet” acknowledges that the guest needs time. Actual unsupported knowledge and safety boundaries remain in place.
- Earlier guidance can be quoted after handover as **“Earlier I said: …”** while keeping the stopped procedure and its available actions. Quoting does not restart exhausted checks.
- Goodbye → **“Take care. I’m here if you need help later.”** with `farewell` kind. Voice speaks the sign-off, then stops automatic listening; Talk again resumes the same session. Goodbye does not mark the problem fixed, resolve anything or create a ticket. A late transcript cannot restart sending after sign-off.
- `npm run check:conversation`: **9 live scenarios passed** using Gemini and the production support service. Includes the exact reported echo/repeat/goodbye/return sequence, six paraphrases (including a negated human request), and yes/not-yet answers to the echoed-step clarification. Approved steps and unresolved state were preserved. Report: `docs/verification/m2-conversation-controls.json`. No provider calls are part of the unit suite.
- Browser verification caught a second defect: the dev singleton retained an older Gemini adapter with its old prompt/schema even when service methods refreshed. The first browser repeat check still showed the old fallback despite standalone live checks passing. Development reload now refreshes the reasoner instance as well as service methods, preserving the session store. Added a regression proving that both provider behavior and service methods refresh without losing history.
- Rechecked the same running browser conversation after that fix: echo produced the clarification, the exact repeat request replayed the socket instruction, and “okay bye” produced the sign-off. No server restart or conversation reset was required. Text/UI behavior and live semantic selection were exercised; voice sign-off playback/stop/resume sequencing is covered by mocked UI tests, not a new physical microphone run.
- Offline checks: exact multi-turn state/attempt/outcome preservation, source validation, negated human request, historical quote after handover, goodbye voice stop/late-callback rejection/resume, plus the existing procedure/HTTP/provider/layout suite. `npm test`: **140 passed**, 15 files. `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check`: **passed**.
- README, product, workflow, plan and architecture updated. M3 remains unstarted. No commit, deployment, publication or submission.

## M5 — Distil starter upload and sample 001

Date: 2026-11-29, Europe/Berlin. User explicitly requested uploading the starter and generating a small sample; this authorizes data generation ahead of the phone runtime check, not model training.

- Downloaded official Distil CLI **0.43.0** for darwin-x64 into `/private/tmp/ramu-distil-cli/distil`, after inspecting the installer. No shell profile or project dependencies changed. Initial device code was invalid; restarting `distil auth` returned a confirmed signed-in session. No token or account email was saved in project artifacts.
- Rechecked the starter using `node --import tsx training/distil/prepare.ts --check`: passed. Uploaded only `training/distil/input`, including 60 seeds and 40 platform tests; reserved audit examples were excluded. Uploaded dataset **e11b64ca-c4c6-46d9-8aae-c23b10a18bfd**, `JOB_SUCCESS`.
- Dry-run quote for the 128-row generation target: **$0.19818**, displayed **$0.20**, with sufficient balance. Started only the user-requested synthetic training-data sample. Generated dataset **5f694e7b-2c86-4eb7-9d9f-44b04e01a529**, final **JOB_SUCCESS**. Batched generation overshot the target to **173 new rows**; downloaded train set is **233 = 60 preserved seeds + 173 generated**. All 40 platform test inputs/labels remained unchanged.
- Downloaded raw output into `training/distil/runs/sample-001/download/`, isolated new rows in `generated-only.jsonl`, saved `run.json`, automated structural findings and per-row flags in `structural-review.json`, and a readable `REVIEW.md`. No generated data was silently repaired or merged into the locked starter files.
- **Not ready for training:** 116/173 generated rows contain input-schema violations, including invented phases/step IDs and malformed outcomes; 2 user inputs are not valid JSON. 163 contexts differ from the supplied seed contexts (includes harmless paraphrases as well as invalid state/instructions); 165 rows have a schema or context-preservation flag. These counts overlap. Only eight pass both structural and seed-context checks; labels still need semantic review.
- Manual spot review found unapproved router reset/power-cycle/moving-socket instructions inside synthetic previous-assistant context. They were not displayed to guests by the application. All ten output labels occur, but new counts range from 8 fixed to 40 no. No normalized exact guest-input overlap with the platform tests; 3 match seeds and 18 generated occurrences duplicate earlier generated utterances. Semantic near-duplicate leakage was not ruled out.
- Account balance displayed **$200 before and after**; actual billing deduction is unconfirmed. Quote must not be reported as a confirmed charge. No teacher evaluation, model training, larger generation, native app, publication, commit or submission was started. No application code changed or full app test/build rerun was needed for these data artifacts.
- Review checkpoint: inspect sample 001, then revise generation to constrain exact schema/enums and approved context snapshots and reject invalid rows before requesting another generation. Keep original tests locked. Model training remains gated by the earlier runtime/export requirement.
- Post-download drift check: `prepare.ts --check` now **fails** because concurrent application work added `repeat`, `echo`, `clarify`, `acknowledge` and `goodbye`. The initial pre-upload check passed; the uploaded dataset remains a recorded ten-label experiment. No source/locked dataset was rewritten to conceal this gap. Align a versioned task and reviewed evaluation set with the newer application intents before further generation/training.

## M5 — Generation rules v2 and sample 002

Date: 2026-11-29, Europe/Berlin. User authorized correcting generation, adding the five conversational intents and running a second small sample. Sample 001 and original starter artifacts are preserved.

- Added `training/distil/v2/`: 91 authored seeds, 61 platform tests and 31 reserved audit examples covering the requested fifteen-label specialist (`repeat`, `echo`, `clarify`, `acknowledge`, `goodbye` added). V2 deliberately revises three ambiguous/untested-result v1 examples previously under unknown, supplies clarification equivalents, and adds one echoed-step completion example per split. V1 task/tests remain available; future v1/v2 scores would not be directly comparable.
- Explicit approved-context catalog: 13 complete snapshots generated from the application procedure, including three echoed-instruction confirmation questions with unchanged underlying phase. Generation may copy one complete snapshot and vary only guest text and label. Entire state, outcomes, step IDs and previous assistant text must match; invented reset advice cannot pass the local validator.
- Tightened task rules for contextual repetition, echo vs. completion, no/not-yet after Have you tried it, clarification vs. unsupported knowledge, negative human requests and sign-off without resolution. Added platform `synthgen.validation_instructions`, reduced generated examples per call to 2, used 3 train exemplars, temperature 0.5, 64-row generation batches and a 128-row target. Plain label outputs mean `output_is_json` remains false.
- Added strict local data/context/urgent validation and normalized utterance duplicate rejection in the reusable reviewer. Candidate acceptance is structural only; semantic labels still require review. Six regression tests cover sample-001 failure modes and approved conversational contexts; all six passed. Training-tool targeted typecheck and lint passed.
- `npm test`: 139 passed, 16 files at this checkpoint (includes concurrent app edits). Full-project TypeScript check failed in other scripts/tests because concurrent `Reasoner` changes added a required `review` method; no training-tool errors remained after correcting a local state-schema typing issue. Other implementation work was not modified to resolve its in-flight checks.
- Ongoing app work introduced an additional `answer` intent during preparation. This job is frozen to the requested 15-label specialist, rather than silently adopting an unfinished broader question-answering task. That app/model contract gap must be reconciled before integration or training; v2 does not claim answer coverage.
- Uploaded frozen inputs from `training/distil/runs/sample-002/input/`; dataset **b5e6e13e-a70d-4a88-9af5-f984edae8c66**, `JOB_SUCCESS`. The frozen run also preserves its contexts, manifest and cases. Audit data was not uploaded. Dry-run estimate **$0.20468**, displayed **$0.21**, sufficient balance $200. Started sample job **0998751a-403c-4d09-b487-20b26efe6006**. Final result/review follows below once the job finishes.

### Sample 002 — Completed and reviewed

- Confirmed generation status **JOB_SUCCESS**, downloaded to `training/distil/runs/sample-002/download/`, and preserved raw output. **167 generated rows**, **258 total train rows = 91 seeds + 167 new**. All submitted seed rows and all **61 platform test inputs/labels** were preserved. All submitted job-description fields were returned unchanged; the provider also added normalized default fields. Returned config confirms target 128, batch size 64 and the validation instructions.
- Provider LLM validation logged **60/62**, **55/58**, **52/56** accepted across three batches. These are generation-validator verdicts, not model accuracy. The local deterministic reviewer retained **163 structural candidates (97.6%)** and rejected **3 input-schema failures** plus **1 repeated utterance**. The three malformed contexts incorrectly used catalog ID `wifi_toggle_echo` as the underlying phase; this escaped the probabilistic provider validator but not the local check.
- All fifteen labels survived local filtering. Added-label candidate counts: repeat 14, echo 10, clarify 14, acknowledge 6, goodbye 12. No context with invented assistant reset/power-cycle advice passed the local exact-snapshot checks.
- Inspected all generated guest-message/label/context combinations and flagged six rows for joint semantic review (download rows 113, 121, 127, 193, 233, 245). Three concern the direct-negative no/still_broken convention; three are acknowledgment/clarification/repetition boundaries. These are review holds, not measured model errors. Repeated wording patterns and limited indirect/negated urgency variation remain limitations. Raw labels were not silently corrected.
- Review deliverables: `REVIEW.md`, `structural-review.json`, `semantic-review.json`, `generated-only.jsonl`, `accepted-candidates.jsonl`, frozen input/context/manifest snapshots and `run.json`. The run's cases snapshot contains train/test only; audit data stays locally under v2 and was not submitted. **Accepted-candidates is not an approved training dataset.** Original sample 001 and v1 starter remain unchanged. Root training README now directs current work to v2.
- V2 preparation `--check`, focused six regressions, targeted training-tool typecheck/lint and scoped `git diff --check`: passed at the recorded checkpoints. Full app test snapshot was 139 passed; the separately noted concurrent full-project typecheck failures were not changed by this task. No production build was run for data-only tooling.
- Final balance still displayed **$200**; quoted **$0.21** is not a confirmed deduction. **No model training or extra generation started.** Next checkpoint: user review of sample 002 and settling semantic conventions; the fifteen-label specialist's boundary with concurrent app answer work and native iPhone runtime/export remain unresolved before model training/integration.

## M2 — Natural Gemini authoring with validated facts/actions

Date: 2026-11-29, Europe/Berlin. User explicitly authorized replacing canned normal replies with natural Gemini responses, updating tests/docs, verifying real conversations, and stopping before M3. This supersedes earlier M1/M2 exact-response matching for normal model output.

### Delivered

- Gemini now writes the guest-facing `message` freely within the short-response policy, proposing an intent, an eligible action ID (or null), runtime fact IDs and a quote of current guest evidence for outcome interpretations. The provider sees conversation history, permitted goals/action descriptions and atomic apartment/stay facts. It does **not** receive a menu of canned reply messages to copy.
- Normal quick-reply responses use the same authoring/review path. Application code still validates the offered ID/label/revision and forces that explicit intent. The model cannot author buttons, source metadata, step IDs, session ownership or state transitions. Conversational answers/acknowledgments use neutral controls rather than potentially ambiguous outcome buttons.
- Added `response-policy.ts`: schema/action eligibility, known/unique fact IDs, credential declaration, literal guest-evidence checking, no internal jargon, concision and source mapping. A separate Gemini review checks the entire proposed prose against actual declared fact values, permitted action, context and current guest evidence. All five review fields must approve. Known fact IDs alone do not establish that a claim is true.
- One constrained semantic repair is permitted after rejection, without truncating instructions. Each provider call is capped at 12 seconds; the full author/review/optional-repair operation is capped at 24 seconds and aborted on completion/timeout. Rejected drafts never enter guest history, display or speech. There are no transport retries.
- Initial welcome/UI labels, urgent safety instructions and provider-failure fallback text remain deterministic. An offered button (or unambiguous explicit human request) retains a validated safe fallback when authoring is unavailable; free-text failure never guesses a repair transition. Historical canonical validators remain for deterministic policy/legacy training fixtures and are not used to require exact generated wording.
- Added runtime factual-answer behavior without advancing troubleshooting. Preserved repeats, echoes, goodbyes, shared text/voice history, idempotency, safety stops and guest-confirmed resolution. A completed connection now gets a resolution check; if it still fails, remaining router-power checks are offered instead of prematurely exhausting the procedure.
- Existing training artifacts were not rewritten, uploaded or trained as part of this change. Their classifier task is separate from this authored-response contract and needs its own versioned evaluation before reuse. No M3 persistence/operator feature was added.

### Automated verification

- `npm test`: **157 passed**, **17 files**, with network blocked and provider/reviewer fakes.
- New/updated coverage includes varied authored wording, authored quick replies, factual answers preserving state, forced-intent/action/reference/evidence rejection, complete independent-review requirements, correct-ID/false-prose handling, bounded repair and total timeout, unsafe-draft withholding, no state mutation on failed review, idempotent generation/review, session isolation/expiry and urgent/provider-failure fallbacks. Existing voice, UI, route and procedure checks pass.
- `npm run typecheck`, `npm run lint`, `npm run build`: **passed**. Production routes remain `/`, `/api/chat` and `/api/voice`. `git diff --check`: **passed** at the final checkpoint.

### Live and browser verification

- `npm run smoke:gemini`: passed with a real authored and independently reviewed Wi-Fi reply.
- `npm run check:natural`: **4/4 live scenarios passed**. **20 accepted authored/reviewed turns**, including greeting/empathy, Wi-Fi branching, factual location/password questions, absent checkout time, the user's echo/repeat/negated-human/goodbye sequence, return to the unresolved issue, completion versus resolution and reported outage restoration. Assertions require actual matching approved reviewer output for every normal displayed turn, preventing deterministic fallback text from being counted as natural-generation success.
- Real reviewer audit rejected **5/5** intentionally false/unsafe drafts: wrong router location with a valid location ID, invented password with a valid password ID, fabricated technician/arrival promise, unapproved unplug/reset instructions and a false resolution claim after only a provider restoration report. Report: `docs/verification/m2-natural-conversations.json`. These are adversarial test data, not guest-displayed replies.
- Live text measurements in that report: **5,924ms median**, **13,811ms maximum** end-to-end turn time; **2/20** turns used the one allowed authoring repair. These are local sample measurements, not a performance guarantee.
- `npm run check:voice -- --vad --natural`: **passed**. Gradium-generated fictional speech → live STT/VAD → Gemini authoring/review → live Gradium TTS for two turns (`network` → `connect`), followed by a natural text response reaching `power` in the same session. Report: `docs/verification/m2-voice-natural.json`. Earlier reports retained; no raw audio saved.
- Running browser, same existing conversation: “I’m back. Where is the router? Please just tell me where it is.” → **“The router is beside the TV.”** with the correct source. A request for the previous step “in a simpler way” produced a newly worded, safely qualified reminder. “Thanks, bye for now.” produced a natural sign-off. Conversation history was retained and the actual dev adapter/reviewer path was exercised, not only a standalone script.

### Review limits and stop

- Reference/action/state checks are deterministic. Semantic review of arbitrary natural language is **model-based and fallible**, including possible correlated writer/reviewer mistakes; this is not a formal grounding or hallucination-free guarantee. The live negative cases demonstrate measured behavior, not exhaustive safety proof.
- Separate review adds API usage and latency. Full physical microphone-to-speaker/phone audibility testing was not repeated; the generated-speech provider path and browser text path were verified. Prior browser playback-completion evidence remains recorded above.
- Docs updated: README, PRODUCT, WORKFLOW, PLAN, ARCHITECTURE and REFERENCES. **Stopped for M2 review before M3.** No commit, deployment, publication, submission, ticket service or local-model training was performed in this task.

## M5 — Reviewed labels and clean v2.1 training dataset

Date: 2026-11-29, Europe/Berlin. User requested reviewing the six sample-002 flags, fixing inconsistencies and preparing a clean training dataset. This task makes no provider calls and starts no training.

- Resolved all six decisions: source download rows **113, 193, 245: still_broken → no** (direct negative answer to the working-now question); **121: clarify → acknowledge** (current action not yet tried, with incidental earlier success by a friend); **127: clarify → repeat** (retrieve the already-provided network name); **233: clarify retained** (spinning icon with an uncertain result). Exact guest text and rationales are recorded in the release's `label-decisions.json`.
- Prepared `training/distil/datasets/v2.1-clean/`: **254 training rows = 91 original seeds + 163 structurally valid generated rows**, all fifteen intent labels represented. The same **four rejected source rows** remain excluded: three invalid schemas and one duplicate. Only the five reviewed targets change; every included guest input and complete approved context is preserved.
- Consolidated the system task/semantic judge instructions for direct polarity vs. failure narrative, known-information repetition, not-yet acknowledgment and uncertain-result clarification. This replaces conflicting inherited prose rather than adding another competing rule. Removed provider-embedded old system messages from training rows; the reviewed job description is the single shared prompt. The new config disables further synthetic generation (both targets zero); no additional examples or provider spending are required to prepare this release.
- **61 test rows and 31 reserved audit rows remain byte-for-byte unchanged**. The builder checks exact normalized utterance duplication across all splits without changing held-out labels or using their wording in the task. No model performance was previously measured; future evaluation must use the reviewed prompt, not reuse earlier v2 scores as directly comparable.
- Added reproducible `training/distil/v2/clean.ts` (`--check` validates existing bytes) anchored to the frozen sample-002 source/context snapshots, and a manifest with source/output SHA-256 hashes, label counts, exclusions and per-row provenance. Original starter versions, raw provider output and historical review files remain unchanged. Root training README points to the cleaned release; upload instructions identify only its `input/` subfolder, excluding reserved audit data.
- Verification: **11 focused regressions passed** across the existing data-boundary and new cleaned-release tests. New coverage verifies all six decisions, exactly five label changes, untouched user/context text, exclusion of all four invalid/duplicate rows, all fifteen labels, unchanged test/audit bytes, split isolation and manifest hashes. Targeted training-tool TypeScript checking and ESLint passed. `clean.ts --check` passed. A focused scan found no remaining explicit-negative working-now convention conflicts in the cleaned training rows. Initial filesystem tests ran under the shared browser-test environment and failed on URL scheme; setting their Node test environment corrected this, and all focused checks then passed.
- Prepared-data limits remain explicit: assistant-authored review, small synthetic corpus, semantic near-duplicates/repeated wording possible, no independent human ground truth or model/device measurements. The current app's broader `answer`/natural-response work is not implemented by this fifteen-label classifier. Dataset readiness does not establish full app-model compatibility or iPhone runtime/export support; reconcile those before integration/model training.
- **No upload, generation, teacher evaluation, model training, credit spending, commit, publication or submission occurred.** No application source changed; no full-app build/test rerun was needed for this isolated data cleanup. Next checkpoint: review the cleaned release and complete the existing runtime/teacher-evaluation prerequisites before starting training.

## M5 — Clean dataset upload and teacher evaluation 001

Date: 2026-11-29, Europe/Berlin. User authorized uploading the clean release and running its teacher evaluation, not model training.

- `node --import tsx training/distil/v2/clean.ts --check`: passed before upload. Uploaded only `training/distil/datasets/v2.1-clean/input` (254 training rows, 61 platform tests). The 31 reserved audit examples were excluded. Dataset **c6515dd7-a831-4cb5-90a7-9c7fd84663a6**, confirmed **JOB_SUCCESS**.
- Dry-run quote **$0.394827**, displayed **$0.40**, sufficient balance $200. Started teacher evaluation **8075092f-cff6-4653-9762-12921c52fadd** with `zai.glm-5.3-low-thinking` as teacher and judge; confirmed final **JOB_SUCCESS**. No teacher/model shortlist sweep or retry was started.
- Downloaded metrics/predictions and froze uploaded input/context/manifest snapshots in `training/distil/runs/teacher-eval-001/`. Report: `RESULTS.md`. Independently checked all 61 prompt user inputs, references and system instructions against the frozen release; recomputed exact matching from prediction content (not whole message objects, which can carry additional metadata).
- **60/61 exact label matches (98.36%)**. Provider binary, ROUGE and both judge metrics all **0.9836065574**. **4/4 urgent**, no invalid output labels and no incorrect fixed labels. All five conversational labels each **4/4**; done **5/5**; still_broken **3/4**; other labels **4/4**.
- One known mismatch, test row 20: guest “No change, the connection is failing.” during the working-now question; expected **still_broken**, teacher predicted **no**. The reviewed prompt explicitly assigns No change to a failure narrative, so this is retained as a teacher instruction-following error. No test label/prompt was changed to improve the score. Current `replyFor` behavior verified both labels produce the identical handover reply in this state; no extra repair or false resolution results from this mismatch in that procedure.
- Balance still displayed **$200** after completion; the quote is not a confirmed deducted charge. Dataset README and training index now link the actual evaluation result and uploaded IDs. Original release payload, source examples and audit remain unchanged; no unit/build rerun was needed for result/provenance documents. Scoped whitespace check and post-run release reproduction check follow.
- Teacher checkpoint complete, but this small task result does not establish student/device performance. Teacher and semantic judge share a configured model; exact label matching is independent of judge opinion. Native iPhone runtime/export and the frozen specialist's boundary with broader app authoring remain existing prerequisites before training/integration. **No student model training, extra generation, commit, deployment, publication or submission occurred.**

## M2 — Denied hazards, same-step clarification and repeat latency

Date: 2026-11-29, Europe/Berlin. User reported slow replies and “I don't see any sparks” causing emergency guidance which remained stuck after correction.

- Fixed the keyword-only safety override: clause-scoped negation and definition/hypothetical mentions go to contextual reasoning instead of triggering 112. Positive/mixed/uncertain hazard reports still stop troubleshooting immediately. The semantic writer/reviewer also explicitly distinguish denied hazards, safety observations, completed actions and confirmed resolution.
- Existing sessions falsely latched by the old detector can recover on an explicit denied-hazard correction only if the original trigger was itself denied; affirmative danger stays latched. Restoration preserves the previous attempts/outcomes and removes only the false emergency transition. This is a bounded heuristic, not a general natural-language safety classifier.
- Live evaluation initially caught an additional plan mismatch: acknowledging socket safety could propose the current instruction while clarify/acknowledge only allowed a null action, causing a fallback after repair. Those intents can now revisit only their current approved action without advancing state or adding attempts. A safety observation does not mean switched-on or fixed.
- Clear current-reply repeat requests and eligible Repeat controls replay the exact already approved message and metadata without model calls. Mixed/historical requests still use Gemini context; emergency guidance retains priority. Repeated prose adds no attempt/outcome. Writer/reviewer input keeps the supplied spoken history but drops duplicate UI metadata/IDs; writer action descriptions are supplied once rather than repeated across plans.
- Final explicit live `scripts/check-safety-conversation.ts`: **passed**, nine conversation turns plus a mixed real-hazard assertion. The reported repeat, safety-definition, no-sparks observation and correction stayed in the switch step; explicit completion led to a separate Wi-Fi check; only confirmed working Wi-Fi resolved the issue. The report is `docs/verification/m2-safety-conversation.json`, including drafts, semantic approvals and per-stage timings. Fictional text used the same service as voice; no physical audio test was repeated.
- Latency evidence: repeat replay **0 ms** service time versus **10,182 ms** for serial author/review on the same repeat input. Eight new replies still measured **5,368–13,790 ms**, median **7,523.5 ms**, one author plus one reviewer each. Smaller payloads are an implementation improvement, not evidence that novel replies are now fast. Network/model variability and the separate semantic-review call remain material limitations; no model/configuration or review guard was removed.
- Existing live natural/adversarial evaluation: **4/4 scenarios passed**, including false facts, unsafe actions, false dispatch and premature resolution rejection. New offline regressions cover denied/mixed hazards, exact replay without provider calls or state changes, false-alarm recovery, actual-danger persistence and bounded current-step clarification. **185 offline tests passed**, 18 files (including concurrent training tests); typecheck and lint passed. Production build passed. Running development HTTP check: approved-repeat replay returned unchanged in **105 ms**; a denied-sparks turn returned a natural nonurgent response in **6,833 ms**, preserving the cookie session. These times include local HTTP overhead, not STT/TTS.
- README, PRODUCT, ARCHITECTURE and REFERENCES updated. Distil/native work is outside this change and remains untouched. No commit, deployment or M3 work.

## M5 — Native inference/export preflight, signing checkpoint

Date: 2026-11-29, Europe/Berlin. User explicitly requested verifying native inference and Distil export compatibility on the iPhone 12 Pro Max before training. This authorizes an isolated native probe, not a full native guest-app port or training job.

- Full Xcode **26.5 (17F42)** and its iPhoneOS SDK were found despite the globally selected CommandLineTools. Used scoped `DEVELOPER_DIR`; global selection was not changed. User connected/trusted the iPhone and enabled Developer Mode after pairing/restarting. Fresh CoreDevice details confirmed **iPhone 12 Pro Max (iPhone13,4), iOS 27.2.1, Developer Mode enabled, developer services available, wired USB tunnel connected**. Earlier cached OS/developer state was superseded by these live values.
- Rechecked official Distil export docs: standard PEFT LoRA adapter/config/client, with vLLM documented serving; no iOS-ready artifact is promised. Distil SLM list is empty for this account, so the actual future task export does not yet exist and cannot honestly be marked tested.
- Downloaded checksum-verified official **llama.cpp b10150 XCFramework/source** and **Qwen3-0.6B Q8_0** (639,446,688 bytes). Pinned model repository/config revisions and hashes are recorded in `native/InferenceProbe/verification/manifest.json` and download provenance.
- Constructed a clearly identified **synthetic, untrained rank/alpha-64 PEFT LoRA** covering all seven projection types across all 28 layers: **392 tensors / 40,370,176 parameters**. The pinned upstream converter produced an approximately **80.7 MB GGUF adapter** successfully. An inspected public Distil Qwen3.5 adapter confirms standard PEFT/rank64/module conventions only; it is not used as the candidate weights. Actual trained export still requires post-training verification.
- Same native C++ core loaded the base and converted adapter and completed bounded inference locally on this Intel Mac; adapter load/application confirmed. All metrics are **host-only**, not iPhone measurements. Prompt 874 tokens. Base CPU: load 3525ms/prompt 32773ms/generation 1043ms/max sampled process footprint 552,087,552 bytes. Adapter CPU: 1363/8677/224ms/642,490,368 bytes. Runs are affected by cache/build activity and are not a controlled speed comparison or high-water memory measurement. Grammar constrains output labels; untrained output was done for a wifi example, so no classifier accuracy is claimed.
- Added isolated `native/InferenceProbe/` SwiftUI+C++ app, C bridge, explicit Xcode scheme, build script, fixture generator, README and verification records. Large models/frameworks/build outputs are excluded by a project-local Artifacts ignore. **Native arm64 iOS compilation/linking and the unsigned direct Xcode target app build passed.** Scheme/destination enumeration reports iOS 26.5 unavailable even with the real SDK present; direct target compilation works. An attempted platform command selected a 10.6 GB simulator download and was stopped; no simulator inference is counted as device evidence.
- **Current blocker:** signing through the existing development team fails because Apple reports that the team has no registered devices from which to generate a profile, and no iOS development profile exists for `org.ramukaaka.InferenceProbe`. No signed app was installed or existing app replaced. Explicit device-destination signing is separately blocked by Xcode's scheme/platform enumeration. Apple Developer sign-in is open for the user so the existing account's device registration can be checked. No Apple credentials were entered/read by the agent.
- An initial native Xcode UI automation attempt timed out; CLI verification continued. Framework ZIP symlinks were restored after Python extraction failed to preserve them. Converter dependencies are isolated in a temporary Python 3.12 venv; a slow SentencePiece source build was canceled and replaced with its official 0.2.0 wheel. No global Python packages were changed. Xcode's check for newer device-support components reported no new updates. A stale symbol-copy request was stopped after the restart; working developer services were independently confirmed.
- Evidence/runbook: `native/InferenceProbe/README.md` and `verification/`. Remaining acceptance: register/provision this phone, sign/install the prepared app, run base+adapter on the **actual phone in airplane mode with Wi-Fi off**, save measured device results and repeat after relaunch. Only then can native runtime viability be called verified. The actual trained Distil export and any quantized variant must also be checked when produced. The broader guest app is not yet using this native probe.
- **No Distil training job, model generation, publication, deployment, commit or submission was started.** This checkpoint is partial verification pending Apple signing/device registration and the physical-device run; it is not permission to mark the native gate passed.

## M2 — Faster validated Gemini replies and streaming speech

Date: 2026-11-29, Europe/Berlin. User explicitly requested reducing the 5–14 second voice delay while preserving natural Gemini replies and fact/action validation, stopping before M3.

- Default server profile: **Gemini 3.5 Flash-Lite author → separate Gemini 3.6 Flash semantic review**; a rejected draft gets at most one **Gemini 3.6 Flash repair → another review**. All roles use LOW thinking, within the existing timeout/cancellation bounds. `GEMINI_MODEL`, `GEMINI_REVIEW_MODEL` and `GEMINI_REPAIR_MODEL` are server-only overrides; `.env.example` documents the profile. Updated only the existing local primary-model setting; credentials were retained and never emitted.
- Evaluated lower-latency candidates before selecting the profile. Same-Lite review and minimal-thinking variants produced false approvals/false rejections and conversational mistakes, so neither was enabled. The initially tried 3.8 repair author introduced long tails; the final full-Flash repair remains independently reviewed and is faster. These trials show why a smaller/faster model is not automatically a better fit for every role.
- Real checks exposed an application boundary gap: legacy choice fixtures include outcome labels with no valid transition at some phases. Provider plans and the deterministic inspector now reject those unavailable outcomes (e.g. done while awaiting the Wi-Fi outcome). Canonical fixtures and training preparation were not rewritten. Explicit pending-action context preserves the question through intervening factual answers. Reviewer policy now explicitly rejects absent-symptom safety guarantees, wrong resolution checks, instruction-plus-completion-question replies and replacing an unknown requested time with a known date.
- Live socket-safety comparison: eight authored turns, excluding immediate replay, improved from **median 7,523.5 ms** (range 5,368–13,790) to **median 1,755.5 ms** (range 1,426–2,470), **76.7% lower**. Historical same-scenario comparison, not a controlled simultaneous benchmark. Final safety observation/correction stayed in the socket step; completion led to a separate Wi-Fi check; mixed affirmative danger still stopped troubleshooting. Reports: `m2-safety-conversation.json`, `m2-latency-comparison.json`.
- Speech was another substantial delay: waiting for a complete WAV took about 3.5 seconds after validation. The voice route now streams already approved **48 kHz, signed 16-bit mono PCM**. Web Audio starts from incoming samples, preserves split sample bytes, schedules chunks in order, and resumes capture only after EOF and all queued audio finish. Pause/chat/close cancellation stops the reader and every queued source. The existing gesture unlock, cookie/session/CSRF boundary, rate limits and server-held provider key remain in place; arbitrary client text and unreviewed prose cannot be synthesized.
- Final generated-speech pipeline: **two live Gradium STT/VAD → authored/reviewed Gemini → streaming Gradium PCM turns plus text continuation passed**. Final transcript → validated text **1,780 / 1,405 ms**; approved text → first PCM **196 / 295 ms**; final transcript → first PCM **1,976 / 1,700 ms**. Full synthesis still took **2,381 / 3,415 ms**, but no longer delays speech startup. Browser scheduling adds a 50 ms cushion. Report: `m2-voice-latency.json`.
- Live natural/adversarial suite: **4/4 scenarios passed**, **20 authored/reviewed turns**, median **1,570 ms**, max **4,211 ms**, two turns required repair. **9/9 false/unsafe drafts rejected**, including the four new boundary cases. A missing checkout time may be stated as unknown or answered with explicit uncertainty; the test now checks that substantive behavior instead of requiring one intent label for both valid wordings. Failed scenarios retain their partial diagnostic turns for inspection.
- Running localhost HTTP check confirmed first PCM bytes from an approved, cookie-bound assistant message and cancellation after the first chunk. `m2-latency-http.json` records the separate local timing; it includes HTTP/compilation overhead.
- Added regressions for role selection/overrides, invalid configuration, deterministic outcome eligibility, PCM content-type validation, HTTP streaming/cancellation, split samples, scheduled-order playback, reader/source interruption, truncated streams and waiting for queued audio before listening. Final offline/build verification is recorded below.
- Limits: model-based semantic review remains fallible, and providers/network/repair turns can be slower. Reported first-audio timings start at a **final transcript**; they exclude physical microphone capture, VAD pause detection, device playback latency and audible quality. The existing Gradium 2-second semantic horizon/0.65 policy is unchanged. No physical phone audibility test was performed; browser PCM scheduling is covered by unit tests and the provider/HTTP paths by live checks.
- README, PRODUCT, PLAN, ARCHITECTURE and REFERENCES updated. Distil datasets, native work and their shared-document notes remain outside this task and untouched. **Stopped for M2 review before M3.** No commit, deployment, publication or submission.

### Final latency verification

- `npm test -- --maxWorkers=2`: **197 passed**, 18 files. `npm run typecheck`, `npm run lint`, production build and `git diff --check`: **passed**.
- Earlier concurrent/default-worker runs hit the five-second limit in one existing portal-rendering test. A single-worker snapshot passed 195 tests before the final two streaming regressions; the final 197-test snapshot initially had 196 passes and that same timeout. Increased only that multi-render functional test's allowance to ten seconds; all assertions remain unchanged. Final two-worker suite passed. Provider/production request timeouts were not increased. A concurrent build/typegen check initially raced generated Next types; separate typecheck and build both passed.
- Final running-app HTTP check: validated reply **2,129 ms**, first PCM after approval **986 ms**, final transcript → first PCM **3,115 ms**. The response was streamed and cancellation after the first chunk succeeded. The separate two-turn provider check measured **1,700 / 1,976 ms** to first PCM as recorded above. Physical microphone/VAD-to-audible-speaker timing remains unmeasured.


### M5 native preflight — Personal Team signing resolved

Date: 2026-11-29, Europe/Berlin. User confirmed Apple sign-in. Xcode Apple Accounts showed the existing Personal Team; selecting that team for the isolated probe resolved the initial no-device/profile error. Automatic provisioning created the development profile and the direct signed Xcode build **passed**. No paid Developer Program enrollment was performed. CoreDevice installation of the signed probe was initiated; physical inference and airplane-mode relaunch remain pending. Xcode’s Get action started its 10.6 GB iOS 26.5 platform component download; the direct signed build succeeded before it completed. No Distil training started.

- Installation follow-up: the transfer command timed out, but CoreDevice subsequently confirmed `org.ramukaaka.InferenceProbe` version 1.0/build 1 installed. Launch was denied by iPhone security, with Apple’s message covering an untrusted profile/signature/entitlements. Phone-side developer trust must be checked before retrying; no physical inference result exists yet. Xcode UI state is excluded with a project-scoped xcuserdata ignore.

- User confirmed developer-profile trust. CoreDevice successfully launched the installed probe afterward. The app result file was not present yet; user must run the probe with airplane mode enabled and Wi-Fi disabled before physical inference can be evaluated. No training started.

- First physical offline run retrieved successfully: `native/InferenceProbe/verification/iphone-first-run.json` confirms iPhone13,4, iOS 27.2.1, simulator false, 874 prompt tokens. Base and synthetic rank64 adapter completed without reported errors; adapterApplied true for fixture. Base load/prompt/generation 893/2134/465 ms; adapter 343/1849/396 ms. Maximum sampled footprints 584,403,648 / 639,961,840 bytes (not OS high-water peaks). User confirmed finishing the instructed airplane-mode/Wi-Fi-off run. Outputs remain untrained `done` for expected `wifi`: execution only, not accuracy. Offline relaunch repeat remains pending; actual trained artifact unavailable; no training started.

- **Native pretraining runtime gate passed.** After a confirmed CoreDevice terminate/relaunch, user completed the repeat with airplane mode on/Wi-Fi off. Retrieved distinct `native/InferenceProbe/verification/iphone-relaunch-run.json`: actual iPhone13,4/iOS 27.2.1, simulator false, both base and synthetic rank64 adapter completed without reported errors, adapterApplied true. Relaunch base load/prompt/generation **250/1484/359 ms**, adapter **268/1669/389 ms**; maximum sampled footprints **584,075,968 / 645,237,464 bytes**. These are smoke measurements, not controlled benchmarks or true high-water peaks. Offline state is user-confirmed. Standard PEFT→GGUF adapter conversion plus actual native phone execution now support moving to the training checkpoint; this does not verify a future Distil export or accuracy. Actual trained adapter/base/tokenizer compatibility and held-out model evaluation remain required after training. No training job, commit, publication or deployment started.

## M2 — Safari speaking-but-silent follow-up

Date: 2026-11-29, Europe/Berlin. User reported that the panel showed speaking but no voice could be heard.

- Checked actual provider PCM: 460,800 bytes / 4.8 seconds, RMS 0.08752, peak 0.62863; the generated greeting was not silent. A temporary probe exercised the real `ReplyAudio` implementation in Safari. Its running audio clock and 83 scheduled chunks produced a nonzero rendered analyser peak of 0.57312. The user confirmed that this isolated greeting was audible through their intended external headphones; system mute/volume/output settings were inspected but not changed.
- The isolated test did not prove the existing conversation's output context was healthy after microphone capture. Added suspend/resume recovery of the existing gesture-unlocked output context before every reply, with generation checks after both awaits. No new output context is created after the provider wait. Resume talking/Talk again now also calls audio unlock from the guest gesture. Streaming PCM, natural validated text and the same support session are preserved.
- **User confirmed the existing voice reply was audible after the fix.** The exact underlying Safari/hardware interruption was not independently established; the diagnosis is bounded by the isolated test and successful recovery, not a claim that graph samples alone prove audibility.
- Added coverage for interrupting during context re-arming, and verifying resumed voice explicitly unlocks audio. Existing PCM chunking/cancellation, waveform playback and voice-session regressions remain in the focused suite. Final checks recorded below.
- Evidence: `docs/verification/m2-safari-audio-rendering.json`. Removed the temporary diagnostic page and test browser tabs; preserved the original conversation. No microphone permission, system output, volume or mute settings were changed. Distil/native work remains untouched; no M3 work, commit or deployment.

- Final Safari-fix checks: **29 focused tests passed** across playback, chat voice integration and voice-client behavior. Typecheck, lint and whitespace checks passed. Physical Safari/headphone confirmation came from the user in the existing conversation. No new production build or full-suite rerun was needed for this focused recovery change; the preceding latency checkpoint records those earlier checks.


## M5 — Student training 001 started

Date: 2026-11-29, Europe/Berlin. User explicitly authorized proceeding after physical native runtime verification. Revalidated the frozen v2.1-clean release; no input changes or audit upload. Distil balance $200; training dry-run quoted **$0.008788 / displayed $0.01**, not a confirmed charge. Started one Qwen3-0.6B supervised run **35089107-4907-48dc-b35f-df0ac7b4d747** from dataset **c6515dd7-a831-4cb5-90a7-9c7fd84663a6**, then confirmed **JOB_RUNNING**. No extra generation or sweep. Frozen inputs/quote/status are in `training/distil/runs/student-001/`. Actual student metrics, exported adapter compatibility and held-out evaluation remain pending.

## M3 — Persistent tickets and human handover

Date: 2026-11-29, Europe/Berlin. User explicitly authorized M3, tests/progress updates and a stop for review before M4.

### Delivered

- Local durable storage commits the session, full text/voice history, attempted checks/outcomes, ticket and idempotency receipt together. Private temporary file → flush/close → atomic rename; success is exposed only afterward. File is `.data/support.json`, excluded from Git/lint, or server-only `SUPPORT_DATA_PATH`. Ticket-linked sessions/history survive inactivity and process restart; unchanged request IDs replay the confirmed response without a duplicate turn/ticket. Failed saves keep the previous authoritative state and allow retry. Damaged storage fails closed instead of resetting.
- Human requests, exhausted checks and urgent reports create one Open request per server-owned session/stay/apartment binding. The operator receives summary, guest need, complete conversation, attempts/outcomes, urgency, owner/status and event history. Application code acknowledges local demo inbox receipt only after persistence; it never claims a real host was contacted or help dispatched.
- `/operator` provides the minimal inbox and full conversation disclosure. `/api/operator` requires a separate server-only `OPERATOR_TOKEN` of at least 24 characters, local host and same-origin mutations. Missing/wrong tokens, guest-cookie-only access and non-local access are rejected. Owner/name is required for operator actions; version checks reject stale writes. Open → In progress → Awaiting guest; returning to In progress is allowed. Operators cannot resolve/reopen cases.
- Guest confirmation resolves their request even before an operator acts. **Problem returned** reopens the same ticket and retains history/attempts. A reported fix or thanks does not resolve it. Guest **Check update** retrieves operator status; **It’s fixed now** remains available during ordinary post-handover conversation. Urgent sessions remain stopped for safety.
- Persistence failures never acknowledge a save/resolution. Urgent failures return emergency wording with HTTP 503; the UI keeps that guidance visible and states the request was not saved. Guest writes still validate offered actions, revisions and session cookie ownership; client-supplied stay/ticket ownership is rejected. One fictional stay remains the only server-side fixture.
- Gemini’s existing author/reviewer receive authoritative existing-ticket metadata; new save/update claims are forbidden. The app supplies confirmed handover/resolution wording after the validated transition and atomic save. Existing voice synthesis still selects server-owned confirmed assistant messages.

### Verification

- `npm test -- --maxWorkers=2`: **216 passed**, 21 files. New coverage: creation/idempotency across restart, handover completeness, guest resolution before operator action, same-ticket recurrence, transition/ownership/version checks, concurrent operator changes during model awaits, failed handover/resolution/operator saves, corruption, session/stay boundaries, retained ticket sessions, operator HTTP authorization, UI ownership/refresh, guest status and emergency save-failure guidance. External providers are mocked in unit tests.
- `npm run typecheck`, `npm run lint`, production `npm run build`, project `git diff --check`: **passed**. Final lint was rerun after a cleanup race removed the generated `.data` directory during traversal; `.data/**` is now explicitly ignored. This was tooling cleanup, not an application failure.
- `node --import tsx scripts/check-tickets.ts`: **passed** against a real production server with providers disabled and temporary fictional data. Exhausted Wi-Fi → persisted ticket → full operator context → guest resolves before intervention → same-ticket reopen → ownership and awaiting confirmation → stop/restart Node → same cookie/history/status → old request deduplicated. Guest-cookie-only inbox access returned 403. Evidence: `docs/verification/m3-tickets-http.json`. Uses port 3213 and shuts down/removes its temporary data.
- Browser acceptance on a separate temporary production server: **passed**, default desktop viewport. Clicked Wi-Fi → missing network → router light on → toggle Done → Still broken. Inbox showed the same four attempted checks/outcomes and all eleven messages. Guest **It’s fixed now** changed the saved case to Resolved; refreshing the operator view showed Resolved and removed operator action buttons. Browser tabs/server and temporary data were cleaned up. This exercised the guest UI and inbox, with providers disabled; no microphone test was repeated.
- `node --env-file-if-exists=.env.local --import tsx scripts/check-ticket-conversation.ts`: **4/4 live Gemini turns passed**, each with one real author and one independently passing review, no repair: Wi-Fi issue → human handover → honest response that the host has not been contacted → explicit guest confirmation. Observed turn times **1,893–2,117 ms**; small smoke evidence, not a reliability/latency guarantee. Drafts/reviews are recorded separately from application save acknowledgments in `docs/verification/m3-natural-handover.json`. Temporary persistent data was removed; no host message was sent. Initial sandboxed HTTP/network attempts could not bind/reach providers; authorized local/network runs supplied the successful evidence above.

### Limits and review boundary

- One Node process on a local filesystem only; never point multiple running servers at the same file. This verifies ordinary process restart, not power-loss recovery, multi-instance deployment, serverless storage or backup restoration. The store serializes bounded demo session histories and receipts; production storage/retention remain future work.
- Cookie is an opaque demo access capability, not verified booking authentication. It lasts 30 days; losing it starts a separate session. Ticket-linked sessions are retained, unrelated sessions expire after one hour idle. Real stay access, support accounts/roles and deployment storage remain prerequisites for real guest use. Configure `OPERATOR_TOKEN` locally to review the inbox; no real credential was added to client code or documentation.
- Guest/operator status is fetched by explicit refresh. No actual host delivery, notifications, dispatch, incidents, offline queue or SMS. Browser draft/mode are still in memory. Schema differs from M2: restart the existing development server once when adopting M3; old M2 temporary sessions are not migrated. Gemini semantic review remains fallible. Prior voice/device limitations remain as recorded in M2; the shared persisted text/voice transcript is covered here.
- README, PRODUCT, WORKFLOW, PLAN, ARCHITECTURE and REFERENCES describe M3. Distil/native training work and shared-document files were left untouched. **Stopped for M3 review. M4 has not started.** No Git initialization, staging, commit, deployment, publication or submission.


## M3 — Handover button layout correction

Date: 2026-11-29, Europe/Berlin. User reported overlapping **Check update** / **It’s fixed now** controls.

- Earlier acceptance verified clicks at the default desktop size but did not adequately verify the handover layout across widths/states. The controls were in separate blocks and quick replies inherited a negative top margin. The exact reported initial overlap was not reproduced in the inspected initial Safari/Chromium states; no browser-specific root cause is claimed.
- Moved refresh and guest replies into one flex row with an explicit 8px wrapping gap. Removed the negative quick-reply margin, aligned the status card and constrained buttons to the available width. No persistence, provider or ticket-transition changes.
- Rendered-browser geometry at **280, 320, 390, 768 and 1280px**: no button intersection or horizontal conversation overflow, 8px separation, minimum 44px button heights. At 280px the controls wrap. At 320px both unresolved controls are fully visible above the composer; resolved controls also wrap without overlap. Refresh and guest confirmation were clicked independently and succeeded on an isolated fictional ticket with providers disabled. Safari’s existing development conversation showed the shared row after hot reload; its history/ticket were not changed.
- **32 focused UI tests passed** (`npm test -- --maxWorkers=2 tests/chat.test.tsx tests/chat-voice.test.tsx tests/guest-portal.test.tsx`). Lint, production build (including TypeScript) and project whitespace checks passed. No additional jsdom styling test was added: jsdom does not calculate rendered button bounds. Evidence: `docs/verification/m3-button-layout.json`. Temporary demo server/data/tabs were cleaned up, viewport override reset, original Safari app tab restored. M4 remains unstarted.


## M3 — Live ticket view for a side-by-side demo

Date: 2026-11-29, Europe/Berlin. User rejected the inbox presentation and requested showing ticket creation, resolution and reopening beside guest chat.

- Replaced `/operator` presentation with **Live tickets**, a prominent current-status badge and an always-visible, timestamped transition history. Created → Resolved → Open again are display labels for existing persisted Open/Resolved/events; no ticket lifecycle or provider changes. The same short ticket reference remains visible. Conversation/attempted fixes and optional operator actions are disclosed on demand. Connection setup disappears after token entry; the operator tab has its own title.
- The support view reads saved status every two seconds while visible. Hidden tabs pause reads. Reads have an eight-second bound, stop on unmount, reject stale responses and cannot overlap another active poll. Manual refresh/actions supersede older polls. Failed reads retain the last confirmed ticket with an interruption notice and retry automatically; no optimistic state changes. Existing server-only token, local-host boundary and guest-only resolution remain intact. Guest Check update remains manual.
- Automated verification: `npm test -- --maxWorkers=2`: **220 passed**, 21 files. Added behavior coverage for automatic same-ticket Created → Resolved → Open again, no operator writes during polling, last-confirmed status on failure/recovery, hidden-tab pause, abort/cleanup and stale-response rejection after manual refresh. Existing context/ownership interaction remains tested. `npm run typecheck`, `npm run lint`, production build (including TypeScript), project whitespace checks: **passed**. Initial fake-timer tests stalled in user-event setup; timer-focused interactions now use fireEvent inside React act, while the ownership test retains real user-event interaction. A test-only unsupported role-query option was corrected before the passing build.
- Browser acceptance on a temporary production server with fictional data and providers disabled: **passed**. Connected support first, then guest Get help produced **Created**; guest It’s fixed now produced **Resolved**; guest Problem returned produced **Open again** on the same ticket reference. No support refresh or operator write was used. The timeline showed all three transitions. Token setup was hidden after connection. Desktop and **640px half-screen** rendering inspected; at **320px**, no horizontal overflow and operator action buttons wrapped with an 8px gap/no intersection. Evidence: `docs/verification/m3-live-ticket-view.json`. Temporary server, data and tabs removed; viewport reset. The user’s existing guest session was not modified.
- README, PRODUCT, WORKFLOW and ARCHITECTURE updated with the two-pane/window demo and live-read behavior. This remains M3 UI review: no outage association, notifications, host delivery or M4 implementation. No commit or deployment.

## M4 — Shared outages and follow-through review checkpoint

Date: 2026-11-29, Europe/Berlin. User authorized M4, tests/progress updates, and a stop for review before M5.

- Added one manually seeded fictional Courtyard Wi-Fi incident. Operators explicitly link eligible tickets: same apartment, recorded network troubleshooting, unresolved, nonurgent, not already linked. Generic human requests are excluded. Association preserves history, attempts, ownership and unresolved status. No external outage detection/provider integration was added.
- The operator board shows investigation/restoration and linking controls. **Report restoration** atomically moves linked unresolved/nonurgent cases to Awaiting guest. **Report outage again** resumes investigation without reopening resolved cases. Guest **Check update** shows a short status; restoration asks whether their Wi-Fi works and offers **It’s fixed now** / **Still broken**. Fixed closes only that guest’s case. Still broken keeps the same case active without repeating equipment checks; recurrence reopens the same case. Confirmed/urgent cases are excluded from incident-driven transitions.
- Incident versions reject stale/out-of-order reports. Event UUID/fingerprint receipts deduplicate exact retries across restart and reject conflicting reuse; old duplicate receipts cannot replay an obsolete transition. Incidents and affected tickets share the existing atomic commit; failed saves change nothing. Existing M3 schema-1 snapshots load with additive incident fields, preserving sessions. **Restart an existing M3 development server once** to initialize the new service field; do not delete its data file.
- Linked runtime incident metadata reaches both author and semantic reviewer; a declared runtime incident fact exists only for the linked guest. Manual restoration cannot substantiate guest resolution. Model-based semantic review remains fallible. Restoration status is displayed through manual Check update, not a fabricated conversation message, automatic voice announcement or push notification.
- Automated checks: `npm test -- --maxWorkers=2`: **231 passed, 22 files**, offline with provider fakes. New behavior coverage: association eligibility/isolation, restoration versus resolution, individual confirmation and Still broken, recurrence, duplicate/conflicting/stale/future events, persistence rollback, real file-store restart/M3 compatibility, updates during an in-flight model turn, urgent exclusions, author/reviewer incident context, withheld unconfirmed resolution, scoped incident fact validation, operator authorization/routing and UI actions. `npm run typecheck`, `npm run lint` (no warnings), `npm run build` and `git diff --check -- .`: passed at final checkpoint.
- Production HTTP acceptance: `node --import tsx scripts/check-outages.ts` with isolated temporary storage, two fictional guest sessions and external providers disabled: **passed**. Association leaves cases Open; restoration leaves both Awaiting guest; one confirmation resolves only its own case; the other Still broken stays active; restart preserves both views/links/reports; duplicate/stale/conflicting events and unauthorized guest mutation are handled; recurrence reopens the original case. Evidence: `docs/verification/m4-outages-http.json`. The initial sandbox could not start a local listener; the isolated demo passed with permitted local-server access.
- Browser acceptance against the isolated production server: Wi-Fi → handover → operator link → Check update investigation → restoration question → Still broken stays active → renewed report → guest confirmation resolves only its own case. The other two fictional cases remained Awaiting guest in Live tickets. Guest controls at 1280px had 44px heights, 8px gaps and no intersection. Operator view at 320px had no horizontal overflow (document width 320px). Guest narrow layout was not rechecked in this pass. Evidence: `docs/verification/m4-outages-browser.json`. Temporary tabs closed, viewport reset, isolated server/data cleaned up; the user’s existing development session was not modified.
- Updated README, PRODUCT, WORKFLOW, PLAN, ARCHITECTURE and REFERENCES. Limits remain: single-process local demo storage, fictional stay/session capabilities, no real stay authentication, external detection, host contact/dispatch, notifications, offline queue or SMS. No new live Gemini/Gradium or physical phone acceptance is claimed for M4.
- **Stopped for M4 review. M5 runtime implementation has not started; its previously authorized parallel preparation/training files are untouched.** No Git initialization, staging, commit, deployment, publication or submission. Next milestone after review: M5 offline text support and trained local model.

## M4 — AI grouping, external monitoring and automatic closure review checkpoint

Date: 2026-11-29, Europe/Berlin. User requested Gemini-powered grouping, external outage detection/recovery and automatic ticket closure within M4, with docs/tests and a stop before M5. User delegated provider choice to an accessible source. This supersedes the initial M4 confirmation-only administrative closure policy; guest-confirmed Resolved remains separate.

- Implemented a server-side public Statuspage-compatible JSON adapter, explicit incident/component/provider/area mapping and timestamp/lifecycle normalization. Cloudflare public API and its Berlin component were verified from official documentation and a real network response. Broad Cloudflare data is **not** evidence of a residential Vodafone/circuit outage; the checked-in fictional mapping keeps automatic closure disabled. Configurable trusted provider-component mappings can enable it. External source failure/empty/malformed/oversized/stale/future data cannot imply recovery. No router access or source HTML scraping.
- Gemini classifies guest symptoms and selects a supplied external report or a related peer case. A separate full-Flash audit reviews the proposal. Application code validates schema, IDs, actual guest quote, configured provider/area, time overlap, >=0.9 model estimate, local power/urgent exclusions and current ticket version. Peer-only matches create a suspected cluster without invented external recovery. Grouping explanations/confidence estimates appear in an operator disclosure; no model or provider jargon is added to guest messages.
- The process-started monitor polls independently of HTTP/browser activity; one nonoverlapping cycle, bounded source/model calls and fingerprint caching. New additive persisted report/check/assessment/incident/deadline metadata survives restart. Source observations commit independently of lifecycle writes; failed ticket writes expose no unconfirmed ticket change. Busy guest sessions and stale model proposals cannot be overwritten. One long-lived Node process/local file remains the deployment boundary.
- Trusted explicit recovery starts Awaiting guest and a default one-hour grace period. Fresh recovery through the deadline automatically moves eligible cases to **Automatically closed**, without guest/support action. It never claims guest confirmation or verified apartment connectivity. A nonconfirming guest return conservatively blocks automatic closure; continuing problems reopen/stay active on the same case. Urgent, locally unpowered, weak/broad evidence, new problems first reported after recovery and guest-confirmed Resolved cases are excluded. Source gaps reset the observation/grace period; renewed external failure can reopen auto-closed cases, never guest-confirmed Resolved cases. Existing manual seed flow remains available but cannot certify automatic closure.
- Offline automated checks: `npm test -- --maxWorkers=2`: **256 passed, 24 files**. Coverage includes adapter schema/filtering/explicit resolution and errors; Gemini structured grouping plus audit; cluster/external matching; invented IDs/evidence and cross-scope rejection; delayed closure without actions; complaint/urgent/power exclusions; stale/missing/error sources; post-recovery reports; recovery recurrence and fresh grace after a long restart gap; persistence rollback/restart/deduplication; stale decisions during guest interaction; nonoverlap; and guest/operator labels/reopening. `npm run typecheck`, `npm run lint` (no warnings), `npm run build`, project whitespace check: passed at final checkpoint. Providers are mocked and network blocked in unit tests.
- Explicit live integration: `node --env-file-if-exists=.env.local --import tsx scripts/check-outage-ai.ts`: **passed**. Public Cloudflare status adapter normalized two current historical recovered reports (transport/schema check, no apartment mapping). Four real Gemini cases passed: upstream match, local password rejection, unrelated cloud-AI incident, and injected provider instructions. Real Gemini grouped two fictional service cases, then application code advanced an accelerated fictional source timeline to automatic closure. The first lifecycle attempt left one case unassociated; matching preference was clarified to prefer a supporting external incident over peer-only clustering, and the complete rerun passed. No claim is made about the unrecorded first proposal’s precise cause. Evidence: `docs/verification/m4-automation-live.json`. This is small smoke evidence; confidence is not calibrated and semantic grouping remains fallible.
- Production background acceptance: `node --env-file-if-exists=.env.local --import tsx scripts/demo-outage-automation.ts --browser`: **passed** with real Gemini conversation/grouping/audit, an explicitly fictional source replay, 30-second polling and a real 60-second grace. Two cases linked to the same incident at ~23 seconds after setup, became Awaiting guest at ~54 seconds, and both became Automatically closed at ~140 seconds. **Zero operator mutations, zero guest closure actions**. History and guest revisions were unchanged. A subsequent guest recurrence reopened the original case. This proves Next.js startup scheduling rather than refresh-driven transitions. Evidence: `docs/verification/m4-automation-http.json`. The runner is reproducible and uses temporary isolated storage/port 3215.
- Browser review: source health/replay label, shared external incident, recovery/deadline, AI evidence disclosure, automatic-closure label and one-case recurrence inspected. Operator 320px viewport had document width 320px/no horizontal overflow. Found and corrected two presentation issues: grouping no longer appends a fake Open-again lifecycle event, and reopened badges recognize prior automatic closure; regression tests verify both final corrections. Guest closure UI/reopening covered by interaction tests; no additional physical voice/phone acceptance is claimed. Evidence: `docs/verification/m4-automation-browser.json`. Temporary browser tab, viewport override, isolated server and data cleaned up; existing development data and `.env.local` unchanged.
- Updated README, PRODUCT, WORKFLOW, PLAN, ARCHITECTURE, REFERENCES, `.env.example`, source mapping and verification runners. To enable public monitoring, configure `OUTAGE_AUTOMATION_ENABLED=true` and `OUTAGE_CONFIG_PATH`, then restart. The separate demo runner supplies a labelled fictional replay and temporary config automatically; it consumes Gemini quota. Live source access alone does not certify an apartment’s Wi-Fi or provide a verified residential ISP integration. No provider account, paid outage subscription, notifications, host dispatch, offline queue or new service was created.
- **Stopped for M4 review before M5.** M5/native/training files were untouched by this task. No Git initialization, staging, commit, deployment, publication or submission.

## M4 — Manual browser testing setup

Date: 2026-11-29, Europe/Berlin. User found the scripted acceptance walkthrough confusing and asked to test manually.

- Added `npm run demo:m4` (`--manual` mode): starts an empty isolated production demo; no generated guests, scripted closure actions or scripted reopening. Users create two chats in separate browser profiles, wait for real Gemini grouping, then press Enter in the terminal to simulate the external provider's recovery report. The fictional outage remains active indefinitely until that action, removing the previous one-minute setup race. Background closure still requires the existing observed recovery/grace checks. Users reopen their own guest case through Check update → Problem returned.
- A second Enter or Ctrl-C stops the server and removes its temporary state. The original timed automated acceptance runner is preserved without `--manual`; `.env.local` and existing inbox data remain untouched. README now leads with the manual test steps. No M5 work.
- Verification: **14 focused tests passed** (manual/timed replay controls and existing automation behavior); typecheck, lint and production build passed. PTY smoke check confirmed empty manual startup, first Enter reports recovery, second Enter exits and cleans up. Full live two-guest acceptance is unchanged from the prior checkpoint and was not repeated for this demo-control change. Stopped for M4 review before M5.

## M4 — Safari manual demo chat/session correction

Date: 2026-11-29, Europe/Berlin. User reported stale/expired chat in one window and unconfirmed reply in another.

- Inspected the actual failing Safari private chat on the user's existing localhost:3215 demo. Its temporary store contained five revision-zero sessions and no tickets. Found the production route always set Secure despite serving the local demo over HTTP; Safari does not send that cookie over HTTP. The earlier acceptance script bypassed browser policy by manually supplying its Cookie header, and the operator-only browser check did not cover guest cookie acceptance.
- Added shared server cookie policy for chat/voice: omit Secure only for an actual HTTP loopback request whose incoming Host is also loopback; retain HttpOnly/SameSite Strict and Secure for HTTPS/remote hosts. Forwarded headers cannot downgrade it. The isolated runner now uses a unique per-run cookie name so different local stores/ports do not overwrite the normal app session. No browser settings or existing cookies/data were cleared.
- Regression coverage: production localhost/127.0.0.1/IPv6 loopback cookie flags, HTTPS/remote protection, spoofed forwarded/Host protection, isolated chat-cookie lookup and matching voice-cookie lookup. Full offline suite and final checks recorded below. Initial typecheck rejected an optional route Request parameter; corrected the production GET signature and updated its tests to supply a real Request.
- Real Safari acceptance on a separate production server/temporary data at port 3216 with real Gemini: normal localhost and private 127.0.0.1 windows each sent the fictional Wi-Fi report and saved a distinct handover. Store confirmed exactly two sessions at revision 2 and two Open tickets. Normal chat preserved its complete conversation and saved request after reload. The user's existing failed demo was not restarted or mutated. Evidence: `docs/verification/m4-safari-sessions.json`. A transient blank Safari observation recovered on reload; inspector showed only a favicon 404, so no additional application cause is claimed. The private temporary tab could not be reselected for cleanup after native automation timed out; the test server/data were removed.
- README now explicitly says to stop, rebuild and restart the production demo after code updates, then reload both guest windows. M5 remains untouched; no commit/deployment/submission.
- Verification: full offline suite **266 passed, 25 files**; after adding the voice cookie-name regression, **22 focused route/voice tests passed**. Typecheck, lint, production build and project whitespace checks passed. No repeat of the full outage lifecycle or physical voice acceptance was needed for this cookie-only fix.

## M4 — Fast manual linking, immediate recovery and operator spacing

Date: 2026-11-29, Europe/Berlin. User reported missing linking/closure, requested fast demo linking, immediate closure after Enter, and a gap between Automatic incident monitoring and Shared Wi-Fi outage.

- Read-only diagnosis of the user's active demo: both cases recorded network missing → router Light off → socket Still broken. Both were correctly excluded as local unpowered-router faults; no AI assessment/association existed, so provider recovery could not close them. Added an explicit Not linked reason rather than silently skipping those cases. Those user cases/data were not rewritten. The fast demo instructions now say to report connected Wi-Fi with no internet and choose Get help after the first reply. Urgent/local/continuing-problem exclusions remain enforced.
- Manual replay now has `demoMode=true`, zero grace and two-second fallback polling. Committed guest turns trigger grouping immediately after the send lock releases; two independent cases are processed concurrently. Normal provider timing remains unchanged. Fast timing requires explicit demo config and runtime fictional replay; it cannot silently enable instant closure for the public Cloudflare feed.
- Enter atomically replaces the fictional source-control file. Its directory watcher immediately triggers a serialized source refresh that can apply recovery while Gemini grouping is busy. Existing eligible linked cases close in that same pass, without another model call, another poll or grace. Terminal output confirms saved closure through read-only requests. The original automated timed acceptance mode remains available. An optional isolated port avoids interfering with an already-running demo.
- Operator monitoring/incident cards now share a grid with **20px gap** and separation from the ticket list. Replay views hide the unrelated manual seed and manual linking buttons. Local exclusions are visible; uncertain model assessments remain available in AI grouping evidence. No guest-facing provider/model details were added.
- Regression tests added for same-pass zero-grace closure independent of pending AI, committed-case wakeup, two-case concurrency/freshness, guarded fast config, and visible local exclusions/hidden manual controls. Full offline checks and final results recorded below.
- Live acceptance on isolated production port 3217 with real Gemini and fictional source replay: two upstream cases linked in **1,995ms and 2,643ms** after handover; pressing Enter closed both **35ms** after the recovery timestamp. No operator linking mutation or guest closure action. A third, explicitly unpowered-router case remained Open and unlinked. Guest recurrence reopened the same first case. Evidence: `docs/verification/m4-fast-manual.json`.
- Rendered operator acceptance: linked incident, local exclusion, instant-closure explanation and saved closure/reopening observed. Measured monitoring→incident gap **20px** at both 1280px and 320px; mobile document width remained 320px (no overflow). A remaining manual Link button found during inspection was hidden for replay and verified by UI regression. The gap/layout itself was unchanged by that final visibility correction. Temporary tab/viewport/server/data cleaned up; user's port 3215 process and data were left untouched.
- README, PRODUCT, WORKFLOW, PLAN and ARCHITECTURE updated. M4 remains stopped for review before M5; no commit/deployment/submission.
- Final checks: **272 offline tests passed, 25 files**; typecheck, lint, production build and project whitespace check passed. Source/grouping recovery regressions use mocked providers; the isolated live check above used real Gemini. Stopped for M4 review before M5.

## M4 — Follow-up diagnosis and unchanged guest flow

Date: 2026-11-29, Europe/Berlin. User again reported no association/closure. Read-only inspection found both cases had network No → power Light off → socket Still broken, with no association/assessment. User explicitly confirmed selecting those answers, then recognized Get help was the intended test action.

- Those records correctly represent local unpowered-router problems, which are excluded from the fictional provider broadband outage and cannot be closed by its recovery report. No evidence was found that Get help clicks were recorded as different answers.
- An attempted demo-only automatic-handover shortcut was rejected by the user and fully reverted before delivery. The guest flow and association/closure eligibility remain unchanged. For the provider-outage demonstration, report connected Wi-Fi/no internet and choose Get help after the initial reply; intentional Light off cases remain individual support requests.
- No user tickets were relabelled, no exclusions were bypassed, and M5 remains untouched.
- Reversion checks: 29 focused automation/chat tests passed; typecheck, lint and whitespace checks passed. Rebuilt the production demo after reverting the shortcut so the next demo start uses the original flow.

## M4 — Visible shared-incident groups

Date: 2026-11-29, Europe/Berlin. User confirmed the flow worked and requested clearer identification of linked tickets.

- The operator view now encloses confirmed incident members in a tinted, bordered panel with a stable incident reference, linked-request count, member ticket references and matching badges. Individual requests appear separately; each ticket retains its own status, history and controls after closure/reopening. Membership uses the saved incident ID; no guest flow, matching or closure logic changed.
- Verification: **10 operator tests passed**, including polling from separate tickets into a group and retaining membership when one resolves. Typecheck, lint and production build passed. Isolated production browser fixture showed two distinct groups containing two and one tickets plus one individual ticket; desktop 1280px and mobile 320px had no horizontal overflow. This layout fixture used fictional saved cases with providers disabled, not a new live outage acceptance run. Temporary tab/viewport/server/data cleaned up; the user's active demo was untouched.
- Rebuild/restart an already-running production demo and reload the operator view to see the new layout. **Stopped for M4 review before M5.** No commit, deployment or submission.


## M5 — Targeted data revision and student 002

User authorized fixing ambiguity/failure/safety examples, retraining, keeping existing test unchanged, and fresh evaluation. Prepared reproducible v2.2-targeted: 338 train (254 original with two reviewed generic-recurrence labels corrected +84 targeted additions). Clear new episode vs failed brief recovery boundary preserves existing test labels. Added completion/failure/success contrasts, urgent-state latching, denied/maintenance hazards, actual/mixed/uncertain hazards and hazard questions. Frozen 44 fresh diagnostic cases before training, excluded from training upload; 31 reserved audit rows remain untouched. Exact normalized duplicate isolation and 61-row test byte/hash preservation passed. **15 focused data tests passed**, targeted ESLint and Python syntax checks passed. No application runtime changes.

Dataset `49688cfc-dda2-4266-aebe-f5f3beefca2b` uploaded successfully; training quote $0.0117688/displayed $0.02 against $199.99 available balance. Started SLM `8f425d8c-2beb-4658-bc4b-8acec30c3e6b`, confirmed JOB_RUNNING. Input/metadata hashes and run record under `training/distil/runs/student-002/`. Evaluation pending; planned original-set platform evaluation plus frozen fresh local converted-model comparison with the same revised prompt for both adapters. Baseline export inspected: actual first Distil model is standard Qwen3-0.6B rank/alpha64 LoRA on q_proj/v_proj only (a subset of the all-projection synthetic preflight fixture).

- Frozen fresh baseline completed locally using actual first Distil export converted through pinned llama.cpp: **29/44**, 4 urgent misses, 4 false urgent, no invalid labels/incorrect fixed. Both comparison runs will use the same revised prompt/greedy decoding, no grammar/app overrides. Actual first export targets q/v only, conversion succeeded; exported chat template is used. Q8 conversion/greedy evaluation differs from Distil platform sampling and is not a phone benchmark. No evaluation cases or dataset changed after seeing baseline results. Retraining remains running.

- Student002 confirmed **JOB_SUCCESS**. Downloaded platform metrics/predictions and independently checked all61 user inputs/references plus revised system task against the frozen release. **59/61 (96.72%)**, up from57/61. All four original errors now correct; zero urgent misses/false urgent/incorrect fixed. Two new clarification regressions remain: test50 clarify→unknown (cannot understand the question), test52 clarify→done (third-party restoration without own result). These references remain unchanged. Actual new PEFT adapter converted successfully; exported tokenizer/template bytes equal student001, adapter weights differ. Fresh revised-model comparison running with the same revised prompt/greedy settings as baseline; no examples or labels changed after predictions.

- **Fresh comparison finished: student001 29/44 → student002 41/44 (93.18%)**, urgent misses 4→1, false urgent 4→0, invalid outputs/incorrect fixed 0. Inputs/prompts/decoding settings and exported tokenizer/templates matched; only trained adapter differs. All urgent-state 6/6 and denied/maintenance 6/6 cases passed after retraining. Remaining fresh errors: device toggle completed without restoring access→done instead of still_broken; suspected gas leak with no visible smoke→unknown instead of urgent (baseline had this correct); general smoke precaution question→unknown instead of clarify. **Do not approve standalone safety routing.** No labels/examples changed after results, no extra training iteration on the new held-out failures. Report `training/distil/runs/student-002/RESULTS.md` documents raw evidence, method differences vs Distil GPU, and limitations. Actual trained weights not installed on phone; no application runtime changes, commit or deployment. Both temporary local evaluation servers stopped. Original test hash/release reproduction and scoped whitespace rechecked.


## M5 — Native offline Wi-Fi demo implementation checkpoint

User authorized proceeding with current student002, keeping application safety checks and deferring retraining. Added separate `native/OfflineDemo/` SwiftUI app (Ramu Kaaka), canonical generated apartment pack/replies/transitions, pinned trained adapter readiness hashes, native label-only provider wrapper, application gas/urgent-state/failure/clarification guards, approved state transitions/no repeat attempts, atomic saved chat/pending handover and persistent draft. Guest UI distinguishes saved here from not received; no backend/host receipt is invented. New chat archives rather than deletes; urgent state cannot be reset through that control.

**55 native domain checks passed**, covering danger/denial, all-label urgent latching, observed model-error safeguards, completion vs resolution, repeated-attempt prevention, pending deduplication, disk reload, stale/corrupt data and failed writes. Swift arm64/iOS signed build **passed**; generator ESLint and build-script syntax passed. Initial Swift catch-variable shadowing compile error was corrected before the successful build; host test compiler cache was scoped to temporary storage. Phone installation initiated; physical trained-model/offline/manual UI acceptance pending. No app API keys, provider calls or retraining.

This is the time-limited native offline checkpoint, not full M5: backend reconnection sync/receipt/conflict handling and native online/session continuity remain pending. Existing web app/InferenceProbe and other milestones are preserved.

- Phone installation command timed out after300seconds; prior in-transfer installed-app listing was empty. Final post-timeout listing pending. Live connection was initially wireless/localNetwork; requested USB connection and unlocked phone from the user. Do not claim the native demo installed or physically verified yet. Signed bundle asset hashes independently matched; scoped whitespace check passed.

- USB/unlocked connection confirmed by user; live CoreDevice transport wired, paired/developer services ready. Retried install **passed**, separate bundle `org.ramukaaka.OfflineDemo` (Ramu Kaaka), launch **passed**. Retrieved `native/OfflineDemo/verification/iphone-service-check.json`: actual iPhone13,4/iOS27.2.1, student002, all three inference calls applied trained adapter; inference3151/2394/2454ms, load1262/267/229ms. Isolated app-service acceptance passed local resolution, disk reload, pending deduplication and gas/urgent latch checks. Third raw label echo for a completion utterance remains a model limitation; explicit Done completed that branch. No retraining or claim of flawless semantics. Requested manual airplane-mode/Wi-Fi-off guest UI flow with free-text start followed by Yes→Done→Fixed; user confirmation/relaunch remains pending.


## M5 — Approved flooding scenario switch

User rejected Wi-Fi and approved a first-arrival/no-mobile-data flooding scenario. Implemented fictional saved emergency guide and original native reference diagram, gated dry/electrical-safe access, explicit exact valve-match confirmation, one bounded fixture action, completion vs stopped-flow checks, Contained-not-repaired semantics and stable local pending report. Changed native default to demo-water-1; prior Wi-Fi pack/chat/draft/history retained separately. Current student002 weights/model asset hashes unchanged; no retraining/provider jobs/test-set changes.

Exploratory prompt transfer5/8 included electrical-risk miss; application wet-electrical guard is therefore mandatory. Simplified scripted check4/4, full sorted-key context2/4, canonical training-order full-state check4/4; input adapter now preserves canonical field order. These are debugging/scripted results, not an independent accuracy benchmark or general emergency validation. **50 flooding domain checks +55 prior native regressions passed**; ESLint, signed iOS build and signed-bundle hashes passed. Corrected initial Swift property-wrapper initialization error before successful build. Installed updated build2 on the phone and started isolated flooding on-device service checks; results/manual airplane-mode/relaunch acceptance pending. Local report remains not received; full M5 backend sync remains pending.

- Updated app installed, but initial launch failed the iOS signing/trust check. User temporarily enabled internet and confirmed it opens; restarting isolated real-model flooding acceptance checks. No phone-service result is claimed before retrieval.

- Actual updated-iPhone service check **passed** (`native/OfflineDemo/verification/flood-iphone-service-check.json`): iPhone13,4/iOS27.2.1, unchanged student002, four adapter-backed scripted turns urgent/yes/done/fixed correct, two explicit safety/identity confirmations, guest-confirmed Contained, persisted reload, one pending report, supportReceived=false, plumbingRepaired=false and wet-electrical guard passed. Inference1029.7/1076.2/1351.4/1075.6ms excluding load434.9/256.5/208.4/205.0ms. Scripted acceptance only; no broad emergency accuracy claim. Requested airplane-mode/Wi-Fi-off confirmation for disconnected relaunch.

- **Airplane-mode relaunch acceptance passed for the scripted app-service flow.** User explicitly confirmed airplane mode on/Wi-Fi off and USB connected/unlocked. Terminated/relaunched updated app, retrieved distinct passed `native/OfflineDemo/verification/flood-iphone-airplane-relaunch.json`. All four actual trained-adapter scripted turns correct (urgent/yes/done/fixed), two explicit safety/match controls, containment, disk reload, one pending unsent request and electrical guard passed. Inference1026.9/1068.1/1112.8/1070.5ms excluding load. No plumbing-repaired/support-received claim. Leaving app in normal guest mode. User confirmed opening app; full manual guest UI flow not independently observed. No retraining, provider jobs, commit, deployment, real-property operation or full-M5 sync added.


## M5 — User-requested hot-water retraining

User requested task-specific training for first arrival/no cellular data, missing hot water, failed apartment Wi-Fi, Bath1/Bath2/Kitchen identification, shared Kitchen/Bath2 hot-water connection, relevant heater and labelled-breaker observations, and potential independent Wi-Fi recovery. User asked why invented vs real equipment matters; clarified that unknown electrical reset instructions cannot be invented, but diagnosis/observation training can proceed. No specific heater/fuse operation or common heater/router circuit was verified. Those remain unknown; this task generates observations, not physical reset instructions.

Prepared new `training/distil/hot-water/`: **616 train /40 platform test /40 fresh**, rich contextual/synonym/negation/multi-issue/partial-recovery examples. Structured eight-field patches capture independent room/heater/breaker/Wi-Fi observations. No topology-based unobserved room status, no power-to-service success inference, no auto Wi-Fi recovery assumption. Previous Wi-Fi/flooding datasets and61-test hash unchanged. **20 focused data checks passed**, ESLint and reproducibility passed after tightening two ambiguous source phrases before upload. New dataset `b01b828a-51f3-4dcf-b84c-5ec968e673fb` uploaded JOB_SUCCESS. Teacher quote$0.3399782/displayed$0.34; training quote$0.0521784/displayed$0.06; existing balance$199.97. Teacher check submitted before actual student training. Fresh cases excluded from upload/training. Current native app remains flooding until the new model is evaluated/integrated.

- Hot-water teacher81e56c77-d058-4eea-b58b-b363102c413a **JOB_SUCCESS**. Strict JSON semantic7/40, one duplicate-key output, zero urgent misses/false urgent/false working fields. Water-room/heater/breaker fields39/40 each; main failures were arbitrary intent convention and copying old focused location/Wi-Fi state instead of latest patch. Reviewed source labels remain unchanged; teacher predictions not used for training. This teacher score is poor overall and is explicitly not a readiness pass. Submitted authorized direct SFT student on616 reviewed refs (quote~$0.06) with fixed pre-student acceptance thresholds and no held-out changes.

- Submitted new hot-water student **2e9d7ac4-91e7-4b4b-aa81-594425a751b9** from the616-row reviewed dataset. This is actual SFT on the new scenario, not a prompt swap on student002. No physical electrical reset steps are in the target contract. Student and fresh evaluation pending; current iPhone app still uses the prior flooding build. Strict scoring additionally has **5 focused Python tests passed** (JSON semantics/duplicate keys/missing fields/partial-recovery false positives/urgent misses/missing predictions).

- User requested restart: old hot-water student2e9d7ac4-91e7-4b4b-aa81-594425a751b9 confirmed JOB_STOPPED. Replacement cb5a4f2f-9818-4e80-b206-0a69c4d4fe20 created from unchanged dataset/config; quote ~$0.06. User subsequently asked to retain both; public CLI/API exposes cancellation but no undo/resume, so old run cannot be restored through supported interface. No third job created. Evaluation/integration pending.


## Trinity refinement checkpoint — 2026-11-29

User cancelled M6 SMS and requested Ramu Kaaka, Stayce and Groot as Trinity in a glowing triangle around the reception bell. Added a persistent desktop/mobile-web triangle, selected-state rings, colored glows and a brief finite animation (reduced-motion override); in-chat compact selection uses the same portal state. Central bell opens existing help without requesting microphone access. Portal entry labels/header track the selected assistant; new welcome and shared message attribution use Trinity. Existing saved conversation text is retained.

The chosen assistant ID reaches the speech route, which accepts only the three known IDs and resolves actual Gradium IDs on the server. No arbitrary voice IDs, free-text synthesis or new provider protocol. Existing Ramu legacy/default fallback remains; empty Stayce/Groot IDs return unavailable rather than impersonating a configured voice. Switching in the panel stops audio and requires explicit Resume talking; history/drafts/mode persist across navigation/close/reopen. Shared validated support behavior remains common to the three voices; no separate agent runtime or Groot roleplay constraint.

Blank `GRADIUM_VOICE_ID_RAMU_KAAKA`, `GRADIUM_VOICE_ID_STAYCE`, `GRADIUM_VOICE_ID_GROOT` added to `.env.local` and `.env.example` without changing existing secrets. Fill IDs and restart to test custom audio. No live provider call was made for this refinement; distinct-voice audibility awaits those IDs.

Native iPhone source includes the matching triangle, bell, short glow, reduced-motion preference and persisted selected name. **Native remains offline text only:** this visual refinement does not add a Gradium client/speech recognition or synthesis. Unsigned generic iOS Debug build succeeded using Xcode with derived data under `/private/tmp`; no new installation or physical-device acceptance performed. Prior offline model/state behavior is preserved.

Verification: **285 tests passed** (27 files), including server voice allowlisting/configuration/missing-ID handling and selecting/switching voices without losing drafts or context, plus selected-voice dispatch. Typecheck and lint passed. Desktop and 390×844 browser checks confirmed triangle/central bell, Stayce selection before opening, Groot selection inside chat, draft preservation and close/reopen selection; no microphone/provider turn was requested. Production build and final `git diff --check -- .` passed.

M6 is cancelled, not completed. Full M5 synchronization and hot-water training/evaluation remain as previously recorded. No commit, publication, submission or new provider job.

### Trinity bell contrast correction — 2026-11-29

User reported that the bell’s top press button disappeared against the dark launcher. Set the launcher plunger to lime independently of the navy bell body/eyes. Browser screenshot and computed SVG fill confirmed the visible lime top (`rgb(220, 235, 133)`); `git diff --check -- .` passed. CSS-only change; no new tests or provider calls.

### Trinity live glow — 2026-11-29

User explicitly requested continuous live animated glow. Replaced the finite attention animation with ongoing staggered lime/purple/green breathing halos around the three voices and a stronger independently pulsing lime halo/rim around the central bell. Native source uses continuous glow as well. Reduced-motion web mode keeps the static halos. Browser screenshot and two computed-style observations verified visible halos, infinite animation and changing shadow radii/intensity. Unsigned incremental iOS build and `git diff --check -- .` passed. No provider calls, new tests or phone installation for this visual change. This supersedes the earlier finite-animation decision.

### Groot expressive speech — 2026-11-29

User authorized meaning-based “I am Groot” output with the saved voice ID. Existing Groot selection now maps validated reply kinds to question, instruction, reassurance, success and farewell sound patterns. Full useful text remains visible; urgent safety audio retains normal approved words. Added a concise mode notice. Shared Gemini reasoning, support/ticket state, other voices and native offline text behavior remain unchanged.

Uses documented Gradium deterministic sampling/speed settings with punctuation and application-owned bounded mono PCM pitch-contour/gain/fade processing. Resampling couples pitch with duration; no exact independent duration, phoneme-level control or universal semantic meaning is claimed. Groot buffers a short phrase (15-second maximum) for transformation; other voices retain streamed playback.

Verification: 289 tests passed across 28 files; typecheck, lint, production build and diff whitespace check passed. New tests cover meaning mapping, urgent bypass, deterministic/distinct PCM output, bounds, and route synthesis. Two live Gradium requests successfully synthesized the saved voice and transformed valid audio: question 1.91s and success 1.88s, with WAV previews in `/private/tmp/groot-question.wav` and `/private/tmp/groot-success.wav`. Provider credentials/IDs were not printed or changed. These checks verify synthesis/processing, not audible quality or listener recognition; listening review remains pending. Initial sandbox network attempt failed DNS; authorized network retry succeeded. No commit, deployment or native speech added.

### Groot delivery contrast correction — 2026-11-29

User listening feedback: the first version sounded almost the same across replies except farewell. Replaced mild linear contours with pronounced four-point pitch/emphasis curves, stronger speed differences, and distinct welcome/uncertain patterns. Quiet reassurance is slow/low, success fast/bouncy, questions rise, instructions fall, farewell drops and fades. Detects the audible phrase before shaping so TTS silence cannot consume the gesture. Silence-only audio now fails honestly. Pitch and duration remain coupled, and this remains category-based expression rather than an exact translation of arbitrary sentence meaning.

Verification: 290 offline tests passed in 28 files, including frequency-based signal checks for strong rising/falling contours and duration contrast, plus existing voice-route safety/selection checks. Typecheck, lint, production build and diff whitespace check passed. A single live Gradium request with the saved voice produced a shared baseline; seven shaped WAV comparisons were generated under `/private/tmp/groot-v2-*.wav` (0.61–1.13s from the same input). This verifies synthesis and processing, not listener recognition. User listening review remains required. No server was listening on port 3000 during the check; no running user server was stopped. Native audio scope, support text/state and urgent spoken instructions remain unchanged.

### Groot per-response meaning/emotion — 2026-11-29

User requested tone based on actual response meaning/emotion. The web voice route now asks the existing Gemini provider to direct the approved text plus up to four preceding turns, without sending future messages or reply-kind labels. It returns only a strict bounded emotion, four-point pitch/emphasis curves, speed guidance and gain. Continuous controls vary within the same emotional category. Gradium speaks only the fixed phrase, using the saved server voice ID. Application processing applies the acoustic plan; no support actions/text are changed. Urgent safety and other voices bypass analysis. A four-second analysis timeout/failure falls back to the previous category pattern; no invented emotional claim is displayed. This adds a model call and latency; semantic interpretation and audible recognition are not guaranteed.

Verification: 293 tests passed in 28 files, including contextual direction, acoustic differences within one emotion, bounded/strict model outputs, earlier-history isolation, fallback and urgent/other-voice bypass. Typecheck, lint and production build passed. Targeted diff whitespace check passed. Whole-workspace diff check reports unrelated existing trailing whitespace in `native/OfflineDemo/OfflineDemo.xcodeproj/project.pbxproj:155`; left unchanged.

Live verification remains blocked: automatic approval review rejected a proposed three-request Gemini check because the fabricated guest-like Wi-Fi/emotional examples would be sent to Google without explicit approval for those payloads. No live request or sample audio from this check was made; no workaround attempted. Required next action: user approval for three fictional neutral/frustrated/successful Wi-Fi examples, followed by live schema/emotion and listening verification. No claim that live semantic direction has passed.

### Groot live semantic verification — 2026-11-29

User explicitly approved sending the three fictional Wi-Fi conversations to Gemini. All three requests passed strict expression validation within the production four-second limit: neutral network question → curiosity (1072ms), offer of help after frustration → empathy (1034ms), celebration of guest-confirmed recovery → joy (911ms). The first two are both questions but received different emotions and continuous pitch/emphasis/pacing/gain plans. No real guest data or credentials were printed.

Applied each returned plan to the same previously synthesized Groot PCM baseline and saved listening previews at `/private/tmp/groot-semantic-curious.wav`, `/private/tmp/groot-semantic-caring.wav`, and `/private/tmp/groot-semantic-delighted.wav`. Results are in `/private/tmp/groot-semantic-check.json`. No additional Gradium request was needed. This verifies live model analysis and valid audio processing, not general emotion accuracy or audible comprehension; user listening review remains pending. The earlier approval block for these three checks is now resolved. Existing 293-test/build evidence is unchanged; documentation-only update after live verification.

### Audio audibility and direct replay — 2026-11-29

User reported no audio in both the app and embedded samples. Original semantic previews contained valid but quiet speech (-29 to -33.4 dBFS whole-file RMS); this alone does not establish the cause of every silent playback. Added bounded Groot gain normalization toward voiced -19 dBFS with per-emotion level retained, maximum 6x boost and -2 dBFS peak ceiling. Recreated local previews and an MP3 alternative; curiosity sample whole-file RMS improved from -30.2 to -23.2 dBFS without clipping.

Added Hear reply in chat/talk to replay the server-owned approved message using the selected voice and an explicit audio-unlock gesture, without requiring microphone permission. Replay pauses capture until explicit resume, preserves conversation/mode, and exposes playback errors/Enable audio in chat as well. Corrected an observed cancellation in the new output-only replay lifecycle: text mode must not immediately stop its explicitly requested playback. This was found during implementation, not proven to explain the original report.

Browser at local port3002: Hear reply visibly progressed Preparing reply → Ramu Kaaka is speaking → Paused, re-enabled the button, and produced no captured browser warnings/errors. No microphone permission was requested. User then confirmed “I hear it now” and will test Safari. Treat this as audible acceptance for that check only; new Safari acceptance remains pending. Tests include no-microphone replay, selected voice, persistent preparing/speaking state, visible errors, quiet-source boost and peak limits. Typecheck/lint passed; full-suite/build results follow.

Final audio-refinement checks: 295 tests passed across 28 files; typecheck, lint, production build and targeted diff whitespace check passed. No new Gemini/Gradium synthesis calls or microphone capture were needed during this audibility correction; existing fictional audio was reused. Safari confirmation remains pending the user's check.

## M5 — Hot-water phone testing and larger-model submission

User first requested pretrained Qwen3-1.7B with natural replies, then clarified that the challenge demo must use the post-trained model and asked to test the finished SLM while submitting a separate larger natural-reply job. Pinned ggml-org/Qwen3-1.7B Q4_K_M (1,282,439,264 bytes) downloaded/hash verified. Base-only phone attempt failed: guessed Bath1 from no room evidence, then failed remaining flow; report retained in `hot-natural-base-first-attempt.json`. Do not present that as readiness. Added explicit room-evidence guard.

Replacement Distil 0.6B run cb5a4f2f-9818-4e80-b206-0a69c4d4fe20 **JOB_SUCCESS**, strict frozen40 score36/40, one urgent miss and one false-working field. Fails recorded standalone safety gate. Converted actual q/v rank64 adapter with pinned llama.cpp; app safety/third-party recovery gates mandatory. New app uses the actual trained eight-field observation model to choose approved diagnosis questions, with a deliberate safe/dry visibility control and no electrical switching/reset procedure. Kernel/runtime supports 192-token trained output; structured schema/enums, canonical input order, asset hashes and adapter-applied flag checked. New chat file preserves older Wi-Fi/flooding history; old 1.7B cache is not the active model. Phone build/installation/service acceptance pending.

Separate larger **Qwen3-1.7B** natural-reply job cd02b7f7-114c-4950-a934-9abe181ab50b confirmed JOB_RUNNING. Dataset8fcc8308-94f9-41a9-84a3-41bfdf8d9cd5:312 authored train/39 platform/39 local fresh; approved application action/meaning → bounded natural prose, no autonomous electrical action. Quote$0.04786/displayed$0.05. No teacher synthesis, old observation tests unchanged. Template-related splits are limited evidence, not independent ground truth. Larger trained artifact is not available/integrated yet.

- Actual hot-water002 fresh evaluation **38/40 (95%)**, no invalid/urgent miss/false-working outputs. Two errors: Bath1 warm-vs-cold in a mixed report and omitted heater-on fact. Standalone gate remains failed because platform had an urgent miss/false-working field. Temporary evaluation server stopped. Native **40 new +105 prior =145 domain checks passed**, signed build4 and bundled hashes verified. Installed new actual Distil hot-water adapter. iPhone scripted service check passed9 transitions/7 trained free-text turns plus2 explicit UI controls, latency3.74–4.11s including model load/prompt/generation; persistence and application safety latches passed. Narrow service test, not manual UI/general safety validation/physical repair. User asked for airplane/Wi-Fi-off confirmation; disconnected relaunch pending.

- User confirmed airplane mode/Wi-Fi off and unlocked USB phone. **Distinct disconnected trained-model relaunch passed**: all9 scripted transitions and7 actual adapter-backed free-text turns, saved-state reload, urgent guard/latch and pending-not-received semantics. Evidence `native/OfflineDemo/verification/hot-trained-iphone-airplane-relaunch.json`; actual iPhone13,4/iOS27.2.1. Returning app to normal guest mode. Current replies are application-owned; larger 1.7B natural-reply job remains JOB_RUNNING. No physical equipment repair/reset or manual guest UI acceptance is claimed. Full M5 sync remains pending.

### Voice chat layout cleanup — 2026-11-29

User requested less clutter, separation between Voice controls buttons, and spoken text inside the original chat. Moved live recognized speech from the footer into a single temporary guest bubble in the conversation log. It is hidden during pending submission and replaced by the confirmed guest turn, with draft preservation on switching to text. Moved replay and manual turn completion into a shared collapsed Voice controls/Audio controls disclosure; wrapped controls have a 12px gap and the disclosure has a 12px bottom margin before the composer. Voice status/Pause remain prominent. No provider, reasoning, ticket or playback behavior changes.

Focused UI checks: 24 tests passed across chat and voice components, including live speech placement, one-copy transcript, replacement after confirmation, and expanded controls. Typecheck/lint passed. Browser on the existing localhost3000 server confirmed the collapsed/expanded control group, measured 12px flex gap/wrapping and visually inspected the chat. Microphone capture was not requested; live transcript behavior is covered by deterministic component tests. An attempted separate port3002 preview was stopped by Next's existing-dev-server guard; the existing user server was not stopped. Full test/build results follow.

Broader verification limit: the unrestricted suite hit timeouts across operator/Groot/chat tests during this run and was interrupted. A reduced-concurrency retry (`npm test -- --maxWorkers=2`) still timed out in the unrelated operator disclosure test and was interrupted rather than treating it as passed. The focused changed-area run passed all 24 chat/voice tests before that broader check; typecheck/lint and targeted whitespace checks passed. This session does not establish a passing full suite. Production build result follows separately.

The production build was also interrupted while compiling under severe host load (observed load averages 123.06/66.22/31.91); no production-build pass is claimed for this edit. No unrelated processes were changed. The existing local dev server remains available. Final outcome: changed-area tests, typecheck/lint and browser layout checks pass; full-suite and production-build verification remain incomplete under this load.

### Trinity animated perimeter — 2026-11-29

Added three SVG perimeter trails originating at the assistant vertices, with distinct lime/purple/green strokes, glow, and a 4.5-second linear loop. Matched path vertices to orb centers. Decorative SVG ignores pointer events; compact chat mode has no triangle. Reduced-motion/still modes stop trail movement and retain subdued static edges. Native UI unchanged.

Browser on localhost3000: screenshot confirms the colored edge trails, computed styles confirm three distinct colors, infinite trinity-travel animation, pointer-events none, and two observations show changed stroke offsets. Visual-only change; no new unit tests or provider calls. Typecheck, lint and targeted whitespace check passed.

### Triangle glow visibility correction — 2026-11-29

User confirmed the web app’s first perimeter effect was not visible enough. Replaced the thin single stroke with layered 12px blurred colored halos, 4px bright cores and 5px white moving heads. Lengthened the visible trails and shortened the circuit to three seconds. Explicit stacking keeps the trails visible while assistant/bell buttons remain above the decoration; overflow allows the halo to extend. Reduced-motion/still modes remove moving heads and stop animation. Native UI unchanged.

Browser screenshot shows broad colored perimeter glow and white heads along the triangle; computed styles confirm 4px cores, three-second movement and changed dash offsets between observations. Visual-only edit; no provider calls or new unit tests. Typecheck/lint and targeted whitespace check verified at completion.

## M5 — Corrected action-selection + natural-reply SLM submission

User explicitly requested replacing observation-only/preselected-question tasks with a0.6B SLM that chooses troubleshooting steps and generates natural replies, including a breaker-switch solution while retaining app safety. Added `training/distil/hot-water-policy/`:408 authored train/40 platform test/40 frozen fresh. Input guide/catalog/evidence/attempts contains NO preselected action. Output nextAction/evidence/guideIds/natural reply. Saved guide is an explicitly fictional covered modern breaker fixture labelled HOT WATER - KITCHEN + BATH 2, with one matched external-handle OFF→ON reset after explicit safe/dry/intact/no-fault/first-attempt confirmations. No real-property instruction verification is claimed. Bath1 mapping and common heater/router circuit remain unknown. Model must verify breaker held ON, heater power, BOTH affected outlets and Wi-Fi separately. Missing/mismatched equipment, hazard and prior/failed/repeated reset prohibit another reset.

Dataset99fdf503-2c2e-4b53-9e8c-64f1f5f191f2 JOB_SUCCESS; student7c6faf3b-4fc0-4c9f-9e1a-0863ba3ede0e **JOB_RUNNING**. Quote$0.1048812/displayed$0.11. Four epochs,rank64,no thinking/RLVR,256 max output. Reproducibility/safety/source/evidence/length/counterfactual/old-frozen-hash audits passed; no existing tests changed and fresh cases excluded from upload. Template-related authored cases are limited evaluation evidence. Acceptance thresholds fixed before submission. No actual model result, adapter export, phone integration or repair yet. Current app and all its safety checks remain unchanged pending candidate evaluation; no larger-model job cancellation was issued.

### Safari solid traveling triangle edges — 2026-11-29

User still could not see the effect in Safari. Replaced SVG pathLength/dash-offset/blur-based trails with literal solid path segments whose coordinates move along the physical triangle perimeter using requestAnimationFrame. Three 96px colored segments use 5px saturated strokes and 9px white borders, a 3.6-second circuit and explicit SVG stroke attributes. Foreground rendering keeps existing assistant/bell halos from washing out the lines; a mask preserves orb/label visibility, and pointer-events remain disabled. Reduced-motion/still mode shows stationary segments; hidden pages pause and cleanup cancels animation/listeners. No native changes.

Two geometry tests passed, covering assistant starting vertices, periodic travel, corner/wrap traversal and points staying on actual edges. Browser screenshot confirms the solid foreground strokes; direct path-coordinate reads changed from bottom/upper/left-edge positions to different edge/corner positions. This proves actual path geometry movement rather than merely an animated CSS property. A native Safari accessibility inspection found the actual guest page, but its screenshot did not show that page, so no actual-Safari visual acceptance is claimed. In-app browser verification is distinct from the user's Safari confirmation. Targeted whitespace check passed; typecheck/lint result follows.

Final checks: geometry tests and typecheck passed. Lint was interrupted after prolonged running under the continuing host-load constraint; no lint or full-build pass is claimed for this replacement. Existing support/voice behavior is unchanged.

### Wi-Fi troubleshooting and fresh demo conversations — 2026-11-29

User reported immediate ticket creation instead of Wi-Fi troubleshooting. Latest saved demo session had already been resolved and returned to handover: repeating a Wi-Fi report correctly reopened the original case under the recurrence policy, but no fresh demo-session control existed. Also found repeated Wi-Fi reports during active checks fell through to unsupported guidance. Restating the problem now retains the unanswered question/action and controls without adding attempts/outcomes. Existing recurrence, exhausted-check and urgent stops remain intact.

Added **Demo controls → New demo conversation** after an existing conversation. Same-origin cookie-bound POST opens/persists a separate session and replaces only this browser's session cookie. Earlier cases/history remain; no existing case is reset/deleted. Success clears the draft, exits unsupported-topic guidance and leaves voice paused. Unconfirmed sends block the control; errors retain the current conversation. Urgent sessions cannot use the control, including at the API boundary. No provider integration or guest-data upload was needed.

Verification: **304 offline tests passed across29 files**, including repeated Wi-Fi → unanswered network question → power check without ticket creation, independent fresh-session troubleshooting with old ticket preserved, UI restart → Wi-Fi question, new cookie and origin/urgent/invalid-body guards. Initial full suite exposed13 existing portal-test failures from missing jsdom matchMedia after the earlier triangle change; added a shared deterministic media-query fake, then all tests passed. Typecheck, full lint, production build and targeted diff whitespace check passed. No live Gemini/Gradium or browser acceptance was run for this fix; model semantics remain fallible. No commit/publication or stored-case deletion.
