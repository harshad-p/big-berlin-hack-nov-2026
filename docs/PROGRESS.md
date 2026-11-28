# Progress

## Current checkpoint

- Date: 2026-11-28, Europe/Berlin.
- M0 definition: drafted and ready for user review.
- Next implementation milestone: M1, text support core.
- Application code, dependencies, unit tests, and live provider integrations: not started.

| Milestone | Status | Evidence |
|---|---|---|
| M0 Definition | Ready for review | PRODUCT.md, WORKFLOW.md, ARCHITECTURE.md, PLAN.md, AGENTS.md |
| M1 Text support | Not started | — |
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
- Guest confirmation can resolve their ticket; external outage attribution cannot.
- Add SMS after offline support as M6, reusing Gemini and the ticket workflow. Requires SMS service, but not mobile data; keep replies short with numbered choices.

## Open implementation checks

- Provider account access, available Gemini model, event credentials/credits, Gradium integration details.
- Fictional apartment fixture and approved troubleshooting procedure.
- Local model export, runtime, target device limits, training turnaround.
- Authentication and deployment storage before real guest use.
- Vonage credits, SMS-capable number, country coverage, inbound webhook setup, and authorized stay association for M6.
- Exact Tavily/ClickHouse rules if those entries become relevant.

These checks do not block defining or scaffolding M1. Missing provider access blocks claiming a live integration works.

## Verification log

- M0: reviewed against this conversation and supplied challenge briefs. No runtime tests applicable to documentation-only work.
- No unit, integration, build, or live-provider checks have run yet.
- SMS documentation update: added M6 scope, acceptance checks, unit-test requirements, workflow, and architecture; optional/submission work is now M7. Documentation only; SMS is not implemented.

## Update format for subsequent milestones

Record: date; milestone; behavior delivered; files changed; exact checks and results; manual demo evidence; remaining limitations; user feedback; next checkpoint.
