# Progress

## Current checkpoint

- Date: 2026-11-28, Europe/Berlin.
- M0 definition: adopted as the baseline for the user-requested M1 implementation.
- M1 text support core: ready for review after the combined Wi-Fi toggle revision. Prior full live suite passed; latest revision passed 59 offline tests and the focused six-turn live Gemini check.
- Application, dependencies, unit tests, and local guest-flow checks are in place. User-supplied local Gemini configuration successfully authenticated and returned a grounded procedure selection.
- Stop here for user review. M2 has not started.

| Milestone | Status | Evidence |
|---|---|---|
| M0 Definition | Baseline for M1 | PRODUCT.md, WORKFLOW.md, ARCHITECTURE.md, PLAN.md, AGENTS.md |
| M1 Text support | Toggle revision verified; awaiting user review | 59 offline tests; typecheck, lint, build; focused 6-turn live check; prior browser and full-suite evidence below |
| M2 Voice | Not started | — |
| M3 Tickets | Not started | — |
| M4 Outages | Not started | — |
| M5 Offline/local model | Not started | — |
| M6 SMS support | Not started | — |
| M7 Optional/submission | Not started | — |

## Decisions

- Prioritize customer happiness and minimal reading over sponsor count.
- Main track: Arbio. Core providers: Gemini reasoning, then Gradium voice.
- Build a standalone mobile-first web app; no fictional booking-app shell.
- Start with English text support for one fictional apartment’s Wi-Fi issue.
- One question or action per reply; default 2 sentences / 35 words, with essential safety exceptions.
- User-approved M1 refinement: switching device Wi-Fi off and back on is one familiar toggle step, followed by one `Done` and a separate resolution question.
- Add features sequentially with unit tests and a user review at each milestone.
- Local trained model and offline synchronization arrive after the online core.
- Standalone offline text-to-speech is not prioritized. Revisit Phonon only with reliable offline speech recognition; M5 remains offline text support. Provider resources and eligibility provenance are recorded in REFERENCES.md.
- Guest confirmation can resolve their ticket; external outage attribution cannot.
- Add SMS after offline support as M6, reusing Gemini and the ticket workflow. Requires SMS service, but not mobile data; keep replies short with numbered choices.

## Open implementation checks

- Gemini account/model access: smoke and full M1 live scenario checks passed with user-supplied `.env.local` using `gemini-3.8-flash`. Gradium integration details remain for M2 after review.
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
