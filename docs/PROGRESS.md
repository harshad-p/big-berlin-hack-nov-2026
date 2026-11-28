# Progress

## Current checkpoint

- Date: 2026-11-28, Europe/Berlin.
- M0 definition: adopted as the baseline for the user-requested M1 implementation.
- M1 text support core: implemented and ready for implementation review; final acceptance remains pending a real Gemini smoke test.
- Application, dependencies, unit tests, and local guest-flow checks are in place. Live Gemini access is unverified because no API key or model ID is configured.
- Stop here for user review. M2 has not started.

| Milestone | Status | Evidence |
|---|---|---|
| M0 Definition | Baseline for M1 | PRODUCT.md, WORKFLOW.md, ARCHITECTURE.md, PLAN.md, AGENTS.md |
| M1 Text support | Implemented; live Gemini check pending; awaiting review | 54 unit/component/route tests; typecheck, lint, production build; browser and local HTTP checks below |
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
- Add features sequentially with unit tests and a user review at each milestone.
- Local trained model and offline synchronization arrive after the online core.
- Standalone offline text-to-speech is not prioritized. Revisit Phonon only with reliable offline speech recognition; M5 remains offline text support. Provider resources and eligibility provenance are recorded in REFERENCES.md.
- Guest confirmation can resolve their ticket; external outage attribution cannot.
- Add SMS after offline support as M6, reusing Gemini and the ticket workflow. Requires SMS service, but not mobile data; keep replies short with numbered choices.

## Open implementation checks

- Gemini account/model access: configure server-only `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env.local`, restart the app, then run `npm run smoke:gemini` and a real free-text conversation. Gradium integration details remain for M2.
- Fictional apartment fixture and approved Wi-Fi procedure are implemented in `src/lib/support/apartment.ts` and `procedure.ts`; they are demo instructions, not real property guidance.
- Local model export, runtime, target device limits, training turnaround.
- Authentication and deployment storage before real guest use.
- Vonage credits, SMS-capable number, country coverage, inbound webhook setup, and authorized stay association for M6.
- Exact Tavily/ClickHouse rules if those entries become relevant.

These checks do not block defining or scaffolding M1. Missing provider access blocks claiming a live integration works.

## Verification log

- M0: reviewed against this conversation and supplied challenge briefs. No runtime tests applicable to documentation-only work.
- At M0, no runtime checks existed. M1 checks are recorded below; no live-provider check has passed.
- SMS documentation update: added M6 scope, acceptance checks, unit-test requirements, workflow, and architecture; optional/submission work is now M7. Documentation only; SMS is not implemented.

## Update format for subsequent milestones

Record: date; milestone; behavior delivered; files changed; exact checks and results; manual demo evidence; remaining limitations; user feedback; next checkpoint.

## M1 — Implementation review checkpoint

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
