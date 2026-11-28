# Working agreements

## Product priority
- Customer happiness is the primary goal. Reduce guest effort, uncertainty, and repetition.
- Guest replies: one short question OR one action at a time. Default maximum: 2 short sentences and 35 words. Safety instructions may exceed this when necessary.
- Use plain language, progressive disclosure, and short action buttons. No paragraph dumps, internal model names, ticket jargon, or raw errors in the guest UI.
- Never claim a repair, dispatch, message delivery, or ticket update succeeded without confirmation from the relevant action.

## Development workflow
- Read `docs/PRODUCT.md`, `docs/WORKFLOW.md`, `docs/PLAN.md`, and `docs/PROGRESS.md` before implementation.
- Consult `docs/REFERENCES.md` before provider integration work; respect recorded scope decisions and distinguish verified documentation from user-reported event guidance.
- Work on one milestone at a time. Finish its acceptance checks and tests, update progress, and present it for review before starting the next milestone.
- Use `docs/PLAN.md` for scope and `docs/PROGRESS.md` for current state, evidence, decisions, and blockers.
- Keep changes within this project. The current Git root is above this folder; never stage sibling projects or unrelated files.
- Do not initialize Git, commit, publish, or submit entries unless requested.
- Use focused unit tests for behavior and regressions; mock external providers in automated tests. No live API calls in the unit suite.
- Keep provider keys on the server. Use fictional guest data for development and demos.
- Prefer simple modules and explicit application state. No multi-agent runtime or extra services without a demonstrated need.
- Coding roles (planning, implementation, verification) are responsibilities, not separate required agents. Delegate only when authorized and useful.
- When finishing a milestone, report what works, test results, limitations, and the next milestone concisely.

## Architecture boundaries
- Provider adapters own Gemini, Gradium, and local-model integrations.
- Application services own troubleshooting state and ticket transitions. Models suggest actions; validated application code executes them.
- Apartment-specific answers must come from the supplied apartment instructions. If information is missing, ask or offer escalation.
- Preserve conversation and attempted steps across voice/text changes and human handover.
- Offline state must distinguish saved locally, pending sync, and received by support.
