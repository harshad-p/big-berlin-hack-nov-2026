# Architecture

## Starting decisions

- M1 implementation: TypeScript, Next.js 16 App Router for the responsive UI and server routes, Vitest for unit tests, React Testing Library for component behavior.
- One application, no separate microservices. Runtime code is in `src/`; provider adapters, support policy/service, and UI have separate modules.
- Gemini is called through a server-side adapter using an event-provided or verified available model ID configured through the environment.
- Do not assume model names, quotas, or credits from the challenge copy are available to our account.
- Start with fictional fixture data and in-memory sessions. Explicitly label persistence limits until milestone 3.
- Add durable local development storage for tickets in milestone 3; choose deployment-compatible storage before hosting.

## Responsibilities

| Module | Owns |
|---|---|
| Guest interface | Guest portal sections, shared apartment guide, conversation, short buttons, details disclosure, pending/error states, later microphone controls. |
| Support service | Session state, approved steps, attempted actions, stop conditions, escalation and resolution. |
| Apartment knowledge | Versioned instructions with stable source IDs and known limitations. |
| Gemini adapter | Provider requests, structured response parsing, timeouts and bounded retries. |
| Response policy | Concision, allowed action validation, evidence/source validation, safe fallback. |
| Ticket service, later | Authorized transitions, ownership, guest confirmation, durable storage, deduplication. |
| Gradium adapter, later | Streaming transcription/speech, interruption and cancellation. |
| Offline engine, later | Downloaded knowledge, local inference, pending actions, synchronization. |
| Vonage SMS adapter, M6 | Inbound webhooks, outbound replies, delivery status, message deduplication, and authorized stay/session association. |

## Model response contract

`GuestPortal` owns My stay/Apartment guide navigation separately from the floating window's open/closed state. It lazily mounts `Chat` on first opening and retains that instance after closing. The fixed panel is a labelled non-modal dialog; desktop portal interaction remains available behind it. Escape/close restores opener focus, falling back to the launcher if that opener no longer exists. Mobile CSS expands the same panel to nearly fill the viewport. `Chat` owns draft/pending/error state, skips scrolling/focusing hidden content, and does not pull focus from another portal control when a reply arrives. The backend session, Gemini adapter and approved transitions are unchanged. The shared fixture supplies fictional stay metadata and apartment instructions.

`RamuBell` is a reusable original inline SVG, not a generated raster or separate avatar. Its decorative SVG is hidden from assistive technology; the launcher, header and assistant message labels identify Ramu Kaaka in text. CSS handles one-shot plunger/body motion; the header enables it only for an active, loaded, non-urgent conversation. Reduced-motion CSS disables animations and press transforms. No timer delays opening, no audio is played, and no provider request is needed for the identity animation.

`getStayExperience` is a deterministic application helper, not a model prompt. It derives the welcome and suggested topics from ISO stay dates, the apartment timezone, and a nonfuture collection event. Arrival day takes precedence for short stays; departure suggestions start on the day before checkout. The server renders `/` dynamically and passes its clock to the client, so build-time caching and hydration clocks do not freeze or disagree on the phase. There is no background tracking or midnight timer; a new page load refreshes the date context.

A first-open Wi-Fi suggestion uses the existing offered `wifi` quick reply after chat loading. It sends only for revision zero, uses the same locking/idempotency/retry path as manual quick replies, and does not restart an existing session. Shared `IssueChoices` renders both portal suggestions and the agent's collapsible complete topic list. `GuestPortal` retains the selected issue, and all portal topic selections navigate to Get help. `Chat` shows unsupported-topic contact guidance locally and sends no topic POST for those choices; its ordinary session GET still runs when opened. Selecting Wi-Fi inside the agent starts only a new conversation with an empty draft. Fictional key collection is display context only, not a validated real-world event, arrival signal or authentication mechanism.

Implemented in `src/lib/support/types.ts`; M1 adds `resolved` and `fallback` kinds:

```typescript
type SupportReply = {
  kind: 'question' | 'instruction' | 'resolution_check' | 'handover' | 'urgent' | 'resolved' | 'fallback';
  message: string;
  quickReplies: { id: string; label: string }[];
  sourceIds: string[];
  stepId?: string;
};
```

Source IDs are internal grounding references; guests may open `More details` to inspect relevant instructions. The model cannot directly alter tickets. Server code validates action eligibility, source IDs, and transitions. Apartment-specific assertions require a supporting source. Guest messages and transcripts are untrusted input and cannot redefine system rules or tool permissions.

M1 wraps the reply in `{ intent, reply }`. Gemini interprets free text using the active procedure, history, outcomes, and supplied eligible decisions. The server validates the schema and requires an exact match to the approved reply for that intent/state, including message, sources, buttons, and step. This deliberately constrains phrasing as well as actions: a valid source ID alone cannot justify an invented assertion. Invalid output gets a short fallback; it is never truncated into an instruction.

Quick replies map directly to application transitions after checking that the ID and label were actually offered. Urgent keyword matches and explicit human requests also bypass provider availability. The Gemini adapter uses a 12-second total timeout and no automatic retries. Gemini 3/4 model IDs request `thinkingLevel: LOW` for constrained procedure selection; other model families keep their default configuration. This setting was introduced after repeated timeouts at the final exhausted-checks turn. Guest-triggered retry preserves the active step and original input.

`/api/chat` holds an opaque HttpOnly, SameSite cookie. Session state is authoritative in one server process; clients send only message, offered quick-reply ID, revision, and request ID. Revision checks and a per-session in-flight guard prevent overlapping turns; repeated request IDs return the same result. Sessions expire after one idle hour, are limited to 100 turns, and the store admits at most 500 sessions. The cookie lasts an hour after GET. No stay authentication or durable storage is implied.

Concision checks catch length and structure. Scenario evaluation checks whether the answer is useful, grounded, and contains only one next step. A passing length check alone does not establish answer quality.

## Session data

- Session/stay/apartment IDs and selected language.
- Conversation messages, with app-text/voice/SMS origin; later include provider message IDs and delivery state for SMS.
- Current issue, attempted step IDs, guest outcomes, and escalation preference.
- Knowledge version and relevant source IDs.
- Later: ticket ID, incident ID, guest resolution confirmation, pending sync operations.

Never log API keys. Default to no stored raw audio. Decide retention before using real guest data.

## Local model boundary

The first local model classifies a problem and selects an approved procedure. It does not improvise repairs. Unsupported inputs produce an honest fallback and a queued request if the guest chooses one.

Before committing to the runtime, verify model export format, target device/browser support, memory, download size, inference latency, and training turnaround. If a laptop helper process is required for the demo, document it: that does not prove phone deployment. Local inference, downloaded guidance, and offline app loading are separate requirements.

## Optional capabilities

SMS is a planned M6 channel: `guest SMS → Vonage webhook → shared support service → Gemini → Vonage SMS reply`. It reuses the response policy and ticket actions rather than creating another agent. The guest needs SMS service, not mobile data; the server still needs internet. Verify stay access before returning private apartment information. SMS and app sessions may share context only after verified association. Basic SMS support is separate from 2FA eligibility.

- Vonage: connected verification during onboarding, later bound to authorized stay access. No claim that SMS works without service.
- Tavily: optional public-information research with sources; apartment troubleshooting still uses approved knowledge.
- Shared incidents: associate tickets and fan out updates; restoration does not automatically close guest cases.
- Security scanning: Aikido after the working core, with documented findings and fixes.
