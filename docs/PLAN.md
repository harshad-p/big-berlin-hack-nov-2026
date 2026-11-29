# Milestone plan

Implement in this order. Each milestone ends with passing automated checks, a manual demo, progress evidence, and user review. Do not bundle later milestones into the first implementation.

## M0 — Definition

- Deliver product scope, workflow diagrams, architecture boundaries, milestones, and contributor instructions.
- Acceptance: guest concision is explicit; online/offline boundaries and ticket semantics are clear.
- Tests: documentation review only; no application behavior exists yet.

## M1 — Text support core

- Scaffold the app and unit-test runner.
- Build the mobile-first chat screen, quick replies, loading/error states, and optional details.
- User-approved M1 interface revision: wrap support in an Arbio-inspired guest portal with `My stay`, `Apartment guide`, and `Get help`. Preserve chat, draft and pending replies across navigation; use only fictional stay data and label integration limits.
- User-approved My stay refinement: automatic welcome from fictional key-collection data and date-based suggestions. No arrival confirmation step, location tracking, push notifications or real key-event integration. Unsupported topics offer honest contact guidance.
- Issue shortcuts remain on My stay and open Get help. The agent also offers all topics in a collapsible picker, keeps stay-relevant topics first, and preserves active conversations and drafts when changing the local topic selection.
- Get help is a floating non-modal chat window over the current portal page. Include a persistent launcher, close button, Escape handling, focus restoration, mobile sizing and preservation of drafts/pending replies across close/reopen.
- Ramu Kaaka identity: reception-bell SVG with subtle eyes, Ask Ramu Kaaka launcher, one-shot tap greeting, reduced-motion support, no audio or looping mascot motion, and no greeting animation on urgent conversations. Keep existing support actions and M2 scope unchanged.
- Add one fictional apartment and an approved Wi-Fi troubleshooting procedure.
- Integrate Gemini server-side with structured responses and validated grounding. The M2 authoring refinement supersedes exact canned response matching for normal turns.
- Track attempted steps; support guest confirmation, exhausted steps, and a human-help request. Until M3, clearly state that support requests are not sent.
- Acceptance: a guest completes a brief grounded conversation without repeated steps; missing knowledge or provider errors produce an honest fallback; mobile layout is usable.
- Unit tests: procedure selection/state transitions; attempted-step tracking; grounding/action rejection; response contract and length handling; timeout/error fallback; quick replies and duplicate-send prevention.
- Manual checks: successful resolution, unresolved issue, unknown question, urgent input, failed API call, narrow viewport.
- Portal revision checks: default stay screen; password disclosure; shared guide instructions; navigation/draft/in-flight preservation; desktop and narrow layouts. No real booking integration is required or claimed.
- Welcome/suggestion checks: apartment-timezone phase boundaries and daylight saving, no claim for missing/future collection events, damage guidance throughout the stay, one-click new Wi-Fi flow without duplicate sends, existing-session preservation, and no provider/host calls for unsupported topics.
- A real Gemini smoke test is required to call the integration verified. Mocked tests alone are insufficient.

## M2 — Voice on the same session

- Add Gradium transcription and speech around the existing Gemini support service.
- Show microphone state and transcript; allow interruption and switching to text.
- User-approved M2 refinement: initial Chat/Talk entry choices, persistent mode across turns and close/reopen, Gradium pause detection to submit voice turns, and automatic listening after playback. Switching to chat stays in text until explicitly changed. Errors/silence pause voice without an automatic retry loop.
- Acceptance: a guest can troubleshoot by voice, interrupt playback, and continue by text without losing context.
- M2 conversational refinement: understand repeats, clarification, acknowledgment and goodbyes in context; preserve repair state and stop automatic listening on sign-off without resolving the issue. Verify the reported multi-turn case with live Gemini as well as offline regression tests.
- Unit tests: transcript finalization/deduplication, stream cancellation, playback interruption, provider error transitions, preservation of session state.
- Manual check: real Gradium → Gemini → Gradium conversation; permission denied; interrupted reply.

### M2 — Natural authoring review checkpoint

- Gemini writes contextual normal replies; the app validates structured action/fact references and authoritative transitions. Full prose receives independent semantic review, with at most one bounded repair. Urgent/failure fallbacks remain deterministic.
- Verify varied wording, fact answers without state changes, unsupported knowledge/injection, no false support/repair claims, no duplicate steps and explicit guest confirmation. Test real reviewer rejection of false prose carrying valid IDs.
- Run offline tests/checks, live natural conversation evaluation, browser context checks and the Gradium pipeline. Record semantic-review fallibility, latency and physical-device limits. Do not start M3.

### M2 — Voice latency follow-up

- Evaluate fast Gemini authoring with a stronger independent reviewer/repair author; keep all fact/action/state checks and bounded repairs.
- Stream already validated speech to Web Audio. Test split samples, ordered playback, cancellation, EOF/queued-audio completion and nonfatal errors.
- Record real provider and running HTTP first-audio timings, conversational/adversarial checks and limits. Review before M3; no ticket/operator work.

## M3 — Tickets and human handover

- User authorized implementation on 2026-11-29. Local single-process persistence and a separate token-protected localhost demo operator inbox; no real host delivery/authentication. Stop for review before M4.

- Add persistent tickets and a minimal operator view.
- Include issue summary, guest need, attempted fixes, and clear ownership/status.
- Guest confirmation can resolve an open ticket before operator intervention; allow reopening.
- Acceptance: tickets survive restart, requests are acknowledged only after persistence, and a guest never needs to repeat troubleshooting context.
- Unit tests: creation/idempotency, allowed transitions, guest confirmation, reopening, persistence failures, session/stay access boundaries, handover completeness.
- Manual check: unresolved chat → ticket → operator view → guest confirms fixed → operator sees resolved state.

## M4 — Shared outages and follow-through

- Initial manual outage flow is preserved as a demo fallback. User authorized extending M4 on 2026-11-29 with Gemini-powered grouping, external detection/recovery and automatic ticket closure. Stop for review before M5.
- Gemini classifies symptoms and matches eligible tickets to supplied external incidents or related peer cases. Independently review model suggestions. Application code enforces provider/area/time scope, actual IDs, evidence quotes, confidence threshold, urgency, local-hardware exclusions and stale-write protection.
- Consume public Statuspage-compatible JSON through a server adapter. Match configured provider/service-area/component IDs; retain source timestamps and explicit incident lifecycle. No router access. Missing events, failed requests, monitoring state and declining complaints are not recovery.
- Poll in the existing Node process after explicit server configuration, independent of guest/operator activity. Expose monitoring health, grouping explanations and shared incidents in Live tickets.
- Explicit trusted recovery starts a default one-hour grace period. Fresh repeated recovery evidence can automatically close eligible cases as **Automatically closed**, distinct from guest-confirmed **Resolved**. Continuing complaints, urgent/local problems and uncertain/broad reports cannot trigger automatic closure. A guest can reopen the same case.
- User-requested fast manual demo refinement: group promptly after saved guest cases; Enter closes eligible linked replay cases immediately without grace/model waits. Preserve normal feed timing and local-fault exclusions; explain exclusions and use consistent operator section spacing.
- Acceptance: two fictional cases are grouped and closed with zero operator mutations/guest closure actions; history and attempts remain; a complaint blocks/reopens only its case. Prove process-started background execution, persistence/restart, idempotency and failure handling.
- Unit tests: source parsing/component filtering, explicit recovery, empty/error/stale/oversized data; AI schema/review/reference/scope validation; suspected clusters; closure deadlines and fresh-source checks; complaint/urgent exclusions; duplicate/stale events, concurrency, rollback, restart and UI labels/actions. No live APIs in unit tests.
- Separate live verification: public source retrieval and Gemini grouping/adversarial scenarios. A reproducible fictional source replay verifies the complete timer/closure flow without claiming a real apartment outage. Cloudflare Berlin public network data is the accessible first integration and remains broad evidence; do not label it Vodafone or a residential circuit feed.

## M5 — Offline text support and trained local model

- User-authorized parallel preparation (2026-11-28): training data, task definition and evaluation tooling may proceed while other milestones are implemented. This does not mark M5 complete or bypass runtime verification before training.
- Clarified target: our own Arbio-style demo app on an iPhone 12 Pro Max, with native on-device inference; not Arbio's actual app, a browser, a cloud endpoint or a laptop helper. Native packaging/inference is not implemented by the current Next.js prototype; validate this deployment path before committing to a student/export.
- Verify the local inference runtime on the actual demo hardware before training.
- Define a narrow classification/procedure-selection task, training examples, and a separate held-out set.
- Train with Distil Labs, export the model, and compare trained vs. base performance. Include a cloud-model comparison for the wider brief.
- Cache the app and apartment guidance after connected onboarding; add explicit download readiness.
- Add offline text inference and queued requests/updates with idempotent reconnection sync.
- Acceptance: disconnect the network and reload the prepared app; resolve a supported issue locally; unsupported issues remain honestly pending; reconnect without duplicate tickets.
- Unit tests: local task output validation, unsupported/urgent routing, cache readiness, queue persistence, ordering/deduplication, retry behavior, stale-version and sync conflicts.
- Evaluation: held-out accuracy, unsupported-case handling, latency, model size, device/runtime details; report actual measurements.
- Offline voice is deferred. Online Gradium voice remains available when connected.

## M6 — SMS support — cancelled

User removed SMS from scope on 2026-11-29. Do not implement Vonage SMS or provision a number/webhook. Wrap up through targeted app refinements; outstanding M5 work is not implicitly complete.

## Trinity refinement — 2026-11-29

- Three selectable assistant voices: Ramu Kaaka, Stayce and Groot, arranged around a central reception bell. Shared conversation, guidance and support state; no separate agent runtime. Groot expressive speech now transforms ordinary audio only; full support wording stays visible and urgent speech stays normal.
- Subtle colored glows and a short attention animation; reduced-motion support. Mobile web and native iPhone triangle design.
- Server-only blank Gradium voice IDs for all three in `.env.local` and `.env.example`. Preserve the existing Ramu fallback; unconfigured new voices fail honestly and retain text.
- Native offline app receives the visual/selection refinement only; it has no Gradium network client or offline speech capability.
- Verify selection/context preservation, server voice-ID allowlist, existing checks, responsive UI and native compilation. Custom audio acceptance waits for the user's IDs.

## M7 — Optional extensions and submission readiness

Select extensions individually after core review; they are not prerequisites for M1–M6.

- Vonage 2FA: complete trigger/delivery/verification/result flow. Test expiry, incorrect codes, retry limits, and stay authorization.
- Tavily: public-information answers with sources and explicit separation from apartment guidance. Test retrieval failures and unsupported conclusions.
- Aikido: inspect and fix findings; prepare the final report image required by its brief.
- Demo/README: document setup, supported scenarios, model usage, limitations, evaluation, and a fallback recording.
- Verify exact side-challenge eligibility and submission requirements before claiming entry.

## Testing conventions

- Unit tests run without keys or network access using deterministic provider fakes.
- Test observable behavior, not implementation details or screenshots of static markup.
- Include meaningful UI interaction tests where behavior spans components.
- Run unit tests, type checking, lint, and production build once scripts exist.
- Real-provider checks are explicit manual/integration checks, never silently part of the unit suite.
- Record commands and results in PROGRESS.md; never mark unrun checks passed.

### M5 current authorized phone checkpoint — 2026-11-29

Prioritize the native offline Wi-Fi demo with student002 and application safety checks; defer retraining. Deliver My stay/guide/chat, bundled hash-verified readiness, actual trained native inference, persisted chat/attempts/local pending requests, and physical airplane-mode/relaunch verification. Full M5 reconnection sync/support acknowledgment, conflict handling and native online-session continuity remain pending; do not mark the whole milestone complete from this offline checkpoint.

### M5 scenario change — flooding

User approved replacing the Wi-Fi demonstration with fictional leak containment after first arrival without mobile data. Retain current weights and defer retraining. Test prompt transfer explicitly; require application-controlled dry-route/electrical checks and deliberate exact-valve confirmation before instruction. Preserve pending report/history; label containment separately from repair. Real property instructions and full backend sync remain outside the controlled demo.

Trinity glow update (2026-11-29): user explicitly requested live animated glow, superseding the finite attention animation. Bell and assistant halos now pulse continuously; reduced-motion mode retains a steady glow.

### Groot expressive speech — 2026-11-29

User authorized meaning-based Groot output using their saved voice ID. Reuse validated reply kinds for explicit sound patterns, including separate welcome and uncertainty patterns; preserve support text, reasoning, actions and urgent safety speech. Verify semantic mapping, PCM transformation bounds, voice-route isolation and existing checks. Listener recognition/audibility is a separate acceptance check; do not claim precise semantic translation from acoustic variation.

### Groot semantic delivery refinement — 2026-11-29

User requested actual meaning/emotion rather than reply kind. Add bounded Gemini delivery analysis over the approved response and earlier context, using per-response continuous sound controls. Keep urgent bypass, deterministic fallback, shared text/state and other voices. Unit tests cover schema/control limits, contextual analysis, varied contours within one emotion, fallback and urgent/other-voice bypass. Live semantic checks require separate recorded evidence.

### M5 corrected policy training — 2026-11-29

User authorized a0.6B model that chooses grounded troubleshooting actions and writes natural replies, including one appropriate breaker reset in the fictional saved guide. Train/evaluate action selection plus prose rather than only extracting labels or rephrasing an app-selected question. Keep hard application prerequisites, exact equipment confirmation, persisted one-attempt limit, hazard stops, failed/repeated-trip stop and independent service verification. Do not change the current app before the candidate is evaluated; preserve earlier held-out sets. Submission is not model or full-M5 acceptance.
