# Architecture

## Starting decisions

- M1 implementation: TypeScript, Next.js 16 App Router for the responsive UI and server routes, Vitest for unit tests, React Testing Library for component behavior.
- One application, no separate microservices. Runtime code is in `src/`; provider adapters, support policy/service, and UI have separate modules.
- Gemini is called through a server-side adapter using an event-provided or verified available model ID configured through the environment.
- Do not assume model names, quotas, or credits from the challenge copy are available to our account.
- Use fictional fixture data. M3 persists sessions and tickets atomically in local single-process storage.
- Add durable local development storage for tickets in milestone 3; choose deployment-compatible storage before hosting.

## Responsibilities

| Module | Owns |
|---|---|
| Guest interface | Guest portal sections, shared apartment guide, conversation, short buttons, details disclosure, pending/error states, microphone/transcript and playback controls. |
| Support service | Session state, approved steps, attempted actions, stop conditions, escalation and resolution. |
| Apartment knowledge | Versioned instructions with stable source IDs and known limitations. |
| Gemini adapter | Provider requests, structured response parsing, timeouts and bounded retries. |
| Response policy | Concision, allowed action validation, evidence/source validation, safe fallback. |
| Support service + store, M3 | Authorized transitions, ownership, guest confirmation, durable storage, deduplication. |
| Gradium adapter | Server token exchange and speech synthesis; browser transcription, interruption and cancellation. |
| Offline engine, later | Downloaded knowledge, local inference, pending actions, synchronization. |
| Vonage SMS adapter, M6 | Inbound webhooks, outbound replies, delivery status, message deduplication, and authorized stay/session association. |

## Model response contract

`GuestPortal` supports native GET form submission (`/?help=open`, `?help=chat`, or `?help=talk`) for support entry buttons before hydration; the server seeds the panel open, and normal chat loading resumes the cookie-bound session. After hydration, the same form is intercepted to open the retained panel without navigation. `GuestPortal` owns My stay/Apartment guide navigation separately from the floating window's open/closed state. It lazily mounts `Chat` on first opening and retains that instance after closing. The fixed panel is a labelled non-modal dialog; desktop portal interaction remains available behind it. Escape/close restores opener focus, falling back to the launcher if that opener no longer exists. Mobile CSS expands the same panel to nearly fill the viewport. `Chat` owns draft/pending/error state, skips scrolling/focusing hidden content, and does not pull focus from another portal control when a reply arrives. Portal entry uses the shared backend session and the validated support service. The shared fixture supplies fictional stay metadata and apartment instructions.

`RamuBell` is a reusable original inline SVG, not a generated raster or separate avatar. Its decorative SVG is hidden from assistive technology; the launcher, header and assistant message labels identify Ramu Kaaka in text. CSS handles one-shot plunger/body motion; the header enables it only for an active, loaded, non-urgent conversation. Reduced-motion CSS disables animations and press transforms. No timer delays opening, no audio is played, and no provider request is needed for the identity animation.

`getStayExperience` is a deterministic application helper, not a model prompt. It derives the welcome and suggested topics from ISO stay dates, the apartment timezone, and a nonfuture collection event. Arrival day takes precedence for short stays; departure suggestions start on the day before checkout. The server renders `/` dynamically and passes its clock to the client, so build-time caching and hydration clocks do not freeze or disagree on the phase. There is no background tracking or midnight timer; a new page load refreshes the date context.

A first-open Wi-Fi suggestion uses the existing offered `wifi` quick reply after chat loading. It sends only for revision zero, uses the same locking/idempotency/retry path as manual quick replies, and does not restart an existing session. Shared `IssueChoices` renders both portal suggestions and the agent's collapsible complete topic list. `GuestPortal` retains the selected issue, and all portal topic selections navigate to Get help. `Chat` shows unsupported-topic contact guidance locally and sends no topic POST for those choices; its ordinary session GET still runs when opened. Selecting Wi-Fi inside the agent starts only a new conversation with an empty draft. Fictional key collection is display context only, not a validated real-world event, arrival signal or authentication mechanism.

Implemented in `src/lib/support/types.ts`; reply kinds include resolution, fallback and conversation farewell:

```typescript
type SupportReply = {
  kind: 'question' | 'instruction' | 'resolution_check' | 'handover' | 'urgent' | 'resolved' | 'fallback' | 'farewell';
  message: string;
  quickReplies: { id: string; label: string }[];
  sourceIds: string[];
  stepId?: string;
};
```

Source IDs are internal grounding references; guests may open `More details` to inspect relevant instructions. Pure greeting input is an application-approved conversational intent. Safety checks retain priority; greeting-plus-problem input still goes through interpretation. Greetings preserve troubleshooting state without another attempt or outcome. The model cannot directly alter tickets. Server code validates action eligibility, source IDs, and transitions. Apartment-specific assertions require a supporting source. Guest messages and transcripts are untrusted input and cannot redefine system rules or tool permissions.

Normal turns now use an authored proposal, not a predefined reply selection:

```typescript
type Proposal = {
  intent: Intent;
  message: string; // Gemini writes this freely within the response policy.
  actionId: 'network' | 'connect' | 'power' | 'switch' | 'wifi_toggle' | 'check' | null;
  factIds: string[];
  guestEvidence: string | null;
};
```

The service builds eligible action plans from authoritative state. `authoringContext` sends goals/action descriptions and an atomic runtime fact catalog, not candidate reply messages. History is available for conversational understanding and repeating what was actually said. The writer receives no control over buttons, reply kind, source metadata, step IDs, session ownership or state transitions. Explicit offered buttons force their validated intent and normally receive newly authored wording. A clear current-reply repeat request or offered Repeat step can replay the exact approved reply without provider calls.

`inspectProposal` rejects invalid schemas, mismatched/forbidden actions, unknown/duplicate fact IDs, undeclared literal credentials, fabricated/missing guest evidence, internal jargon and overlong output. Runtime fact IDs map to values and apartment sources. A separate Gemini review audits the COMPLETE proposed sentence against the declared fact values, permitted action, current guest evidence, history and response policy. All five review fields must approve: intent, facts, action, unconfirmed claims and one-step behavior. Valid fact/source IDs alone never establish that a sentence is true. Rejected drafts get at most one constrained authoring repair and another review; they are not truncated or displayed.

After approval, application code builds the UI metadata and executes the validated procedure transition. Conversational fact answers, greetings and acknowledgments preserve state and use neutral Repeat/Get help controls rather than ambiguous repair-outcome buttons. Physical actions and progress remain bounded by the approved procedure; completing a connection leads to a separate resolution check, and a failed connection check still offers remaining power checks.

Each author/reviewer request has a 12-second cap; the complete author/review/optional-repair operation has a 24-second cap with cancellation. There are no transport retries. Gemini 3/4 model IDs retain low thinking. The default author is Gemini 3.5 Flash-Lite; independent review and bounded repair use Gemini 3.6 Flash. Role overrides are server-only; an explicitly configured different author retains same-model review/repair unless overridden. Urgent safety guidance and provider-failure fallbacks remain deterministic. On provider failure, an explicitly offered button can still execute its already approved action with safe fallback text; free text does not advance state by guessing. Known explicit human requests retain honest booking-contact fallback. The canonical `replyFor`/`validateDecision` text remains for deterministic fallback policy and legacy training fixtures; normal generated prose does not pass through its exact-wording check.

This is layered validation, not a formal proof of arbitrary natural language. The structured action/fact references and transitions are checked deterministically; semantic prose review is model-based and can make mistakes, including correlated mistakes with the writer. Tests and live adversarial evaluations measure that boundary. Review adds latency and API usage; unavailable/unapproved prose fails closed to a safe response.

`/api/chat` holds an opaque HttpOnly, SameSite cookie. Session state is authoritative in one server process; clients send only message, offered quick-reply ID, revision, and request ID. Revision checks and a per-session in-flight guard prevent overlapping turns; repeated request IDs return the same result. Sessions expire after one idle hour, are limited to 100 turns, and the store admits at most 500 sessions. The cookie lasts an hour after GET. No stay authentication or durable storage is implied.

Concision checks catch length and structure. Scenario evaluation checks whether the answer is useful, grounded, and contains only one next step. A passing length check alone does not establish answer quality.

## Session data

- Session/stay/apartment IDs and selected language.
- Conversation messages, with app-text/voice/SMS origin; later include provider message IDs and delivery state for SMS.
- Current issue, attempted step IDs, guest outcomes, and escalation preference.
- Knowledge version and relevant source IDs.
- M3: server-owned stay/apartment binding, ticket ID, ownership/status, transition history, guest confirmation and durable request receipts. Later: incident ID and pending sync operations.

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

## M2 voice boundary

`VoiceClient` owns one microphone WebSocket or one speech playback operation. An operation generation invalidates late permission, network, stream and playback callbacks. Cancellation aborts HTTP, closes the socket, disconnects the AudioWorklet, stops microphone tracks, closes the audio context, stops the Web Audio playback source. Setup waits for `ready`; capture sends 80ms signed little-endian PCM at the actual context sample rate. Done speaking flushes residual worklet samples before EOS; Gradium's terminal EOS finalizes the transcript. Timestamp-keyed segments prevent duplicate transcript fragments without discarding intentional repeated words. Gradium semantic VAD with a 2-second horizon above 0.65 finishes a turn only after transcript words exist. Terminal EOS dispatches one final-transcript callback; an explicit Done speaking action uses the same finish path. There is no automatic provider reconnect. Capture stops after 60 seconds; setup/finalization and synthesis have bounded timeouts.

`GuestPortal` retains the selected text/voice mode while `Chat` stays mounted; generic entry offers a choice once, and direct Chat/Talk buttons choose the requested mode. `useVoice` integrates each operation into that mode. Final voice transcripts append to an existing draft and use the ordinary `/api/chat` send, revision, lock and retry path automatically. Capture waits for a loaded session and pauses during an in-flight send or speech playback; normal playback completion starts the next recording in voice mode. Optional `channel` metadata records guest voice/text provenance; it does not change model permissions or procedure transitions. All assistant text remains validated by the support service before synthesis. Interruption cancels audio only; it never rolls back a confirmed turn. Close/hidden-tab cleanup preserves history, draft and pending chat requests. Switch to chat cancels capture/playback and reveals the preserved draft; text mode remains selected through replies and reopening. Stop audio/Pause voice, empty speech and transcription/permission errors pause the loop until Resume talking. Hidden tabs also pause explicitly; panel closing releases resources and reopening resumes its selected mode. No audio is captured while the assistant is replying. A full page load resets the in-memory choice unless a native Chat/Talk entry URL selects one.

`/api/voice` requires the existing session cookie, same origin and a localhost host; it never creates a session. `SupportService.read` returns a copy and rejects expired sessions. The local-demo endpoint caps spending at 12 requests/session/minute, issues a fresh single-use token for each STT WebSocket, or synthesizes a selected server-owned assistant message. Clients cannot submit arbitrary TTS text. Gradium credentials remain in the server adapter. REST TTS fits our complete short replies; the browser decodes the resulting WAV into a reusable Web Audio context unlocked synchronously by the Talk gesture. Playback sources can be stopped directly; late decoded output is ignored after cancellation. Output failures use a nonfatal warning callback and allow the next listening turn. Raw audio and tokens are not stored or logged by application code. This is local-only until real stay authentication exists; cookie presence is not authentication. M3 persists the same shared session and its text/voice provenance; raw audio is still not stored.

Development hot reload refreshes `SupportService` methods and the Gemini reasoner instance (including its prompt/schema) on the existing singleton so a policy fix reaches the running app without discarding session history. This is development-only and assumes the session data shape is unchanged; schema/configuration changes still require a restart. Production does not patch instances.

## Conversational interpretation

The decision vocabulary includes `repeat`, `echo`, `clarify`, `acknowledge` and `goodbye`, alongside troubleshooting and greeting intents. Gemini is instructed to interpret the whole utterance with history, preserving the distinction between negation/correction and an actual failed step. Unambiguous standalone human requests and exact echoes can force a semantic intent, while Gemini still authors and reviews the response. Mixed/negated requests use model context. An echo never implies completion.

The service supplies context-dependent permitted actions and runtime facts, including previously reviewed guidance in its own message history. Model-authored repeats omit `stepId`; immediate replay retains the existing reply metadata but never advances state; conversational intents never append a repair attempt/outcome. Historical guidance after a stopped procedure is labelled “Earlier I said” and retains the stopped state's available actions. This does not authorize further equipment checks. Confirming that an instruction was tried leads to a resolution check, not a resolved issue. Application code validates structured references/actions and assembles metadata; full prose receives separate semantic review.

A `farewell` reply is a conversation boundary, not an issue status. The voice hook tracks that specific assistant message ID, speaks the sign-off if voice is active, and does not auto-start another recording after playback. Talk again acknowledges that boundary and resumes without resetting the support session or attempted steps. Late transcript callbacks after sign-off are ignored.

### M2 latency and denied-hazard corrections

The immediate hazard matcher checks negation within each clause. Affirmative/mixed hazard reports still bypass provider availability. Negated/definition mentions go to contextual authoring and review. Only an explicit correction of an originally denied hazard can restore the pre-emergency state of a session falsely latched by the old detector; positive danger reports remain latched.

Clarify/acknowledge plans can revisit their current approved action while preserving attempts/outcomes. Socket safety alone never authorizes completion/resolution. Provider history retains every supplied spoken word and role while omitting IDs and duplicated UI metadata. Writer actions are supplied once as a shared dictionary rather than repeating their descriptions in every intent plan. Reviewer calls still receive the complete permitted action and safety conditions. New prose still requires the separate semantic review; the replay path uses text already approved in that session.

### M2 streaming speech and role-specific latency profile

The provider adapter owns model selection. Fast normal authoring is followed by a separate full-Flash semantic audit. At most one rejected draft goes to the stronger repair author, followed by another audit, within the existing total timeout. Minimal-thinking and same-Lite review were evaluated and rejected after conversational mistakes/false approvals. No semantic review is skipped to achieve the latency improvement.

The provider-facing plans exclude outcome intents that cannot transition from the current state, and the deterministic proposal inspector enforces the same check. Legacy `choicesFor`/canonical training fixtures remain unchanged. For example, `done` cannot answer an outstanding Wi-Fi outcome question; reporting an untested restoration must preserve that question. A missing requested time must be acknowledged explicitly even when its date is known.

Gradium REST `output_format: pcm_48000`, `only_audio: true` returns raw streaming bytes (`application/octet-stream` observed live). The adapter accepts that content type only for the requested PCM format. The authenticated/local voice route proxies it as `audio/pcm` with `X-Audio-Sample-Rate: 48000`. It still accepts only IDs of server-owned assistant messages after validation, never client-supplied text or unreviewed model tokens.

`ReplyAudio.playStream` converts signed little-endian 16-bit samples incrementally, preserving a split sample across network chunks. It schedules buffers with a short startup cushion and advances the schedule by buffer duration. The stream can finish before playback: the completion callback requires EOF AND no scheduled sources. Starvation between chunks does not resume capture. Cancellation invalidates late reads, cancels the reader and stops/disconnects every queued source. Empty or truncated PCM fails through the existing recoverable audio notice; unsupported sample rates are rejected. WAV playback remains supported for existing callers.

### M2 Safari output recovery

Before WAV decoding or PCM scheduling, stop old sources, suspend and resume the existing gesture-unlocked output context, and verify it is running. Safari can keep an old context silent across capture/hardware changes even when its reported state is running; fresh-context rendering alone does not validate the conversation path. Check the operation generation after each await so interrupted re-arming never schedules late audio. Resume talking/Talk again also unlocks audio synchronously from its user gesture. The fix keeps the existing shared chat/session, streaming transport and microphone-off-during-playback behavior.

The user confirmed that the isolated Safari test greeting was audible through their headphones, and then confirmed the existing voice conversation was audible after this recovery change. Nonzero PCM and rendered analyser samples were measured separately from that physical listening confirmation. No system audio settings were changed. The temporary diagnostic route was removed.

## M3 persistence and human handover

`SupportService` owns ticket transitions; `SupportStore` owns snapshot persistence. Production uses `FileSupportStore`, tests default to isolated memory or temporary files. `.data/support.json` (or `SUPPORT_DATA_PATH`) is schema-versioned, private to the OS user, and excluded from Git. A turn works on a copy; session state, full history, attempts/outcomes, ticket and request receipt are serialized to a private temporary file, flushed, closed and atomically renamed. Only then does the service expose the new state and acknowledge handover/resolution. A failed save rolls back the turn and permits retry with the same ID. Emergency save failures return validated safety wording with HTTP 503; the UI retains it and explicitly says the request was not saved. Corrupt/unknown-schema files fail closed, never reset silently. This is process-restart durability, not a tested power-loss/disaster-recovery guarantee.

One ticket per server session/stay/apartment binding. Its summary/guest need, urgent flag, attempted steps, outcomes, status, owner, timestamps, version and event history accompany the authoritative transcript. Urgent and handover replies create an Open ticket. Models receive only authoritative existing ticket metadata and cannot save, assign or close anything. Save acknowledgments are application-authored after validated decisions and before atomic commit; they are returned/synthesizable only after that commit. Existing request receipts replay their original confirmed response, even after restart; explicit refresh retrieves newer operator state. Operator mutations occurring during model awaits are retained.

Operators can assign an owner and move Open → In progress → Awaiting guest, or return Awaiting guest to In progress. They cannot resolve/reopen a case. Guest-validated resolution can close an Open/In progress/Awaiting guest case; recurrence reopens the same ticket, preserving attempts and owner. Resolved requests reject operator updates. Versions reject stale operator writes. Guest routes take the HttpOnly cookie only; client-supplied stay/session/ticket ownership is rejected. One fictional stay is configured server-side; no real booking authentication or cross-channel stay linking exists.

`/operator` serves no guest data until `/api/operator` validates the separate server-only `OPERATOR_TOKEN` (minimum 24 characters, constant-time comparison), a local host, and same origin for mutations. Tokens stay in component memory, never URLs/localStorage/cookies. All inbox/chat API responses disable caching. Ticket-linked sessions survive inactivity and restarts; unrelated idle sessions expire after an hour. Cookies last 30 days; losing the cookie does not recover a ticket. Retention/real authentication, shared deployment storage and multi-process locking remain prerequisites for real use. Run one process per data file; M5 offline queues remain absent. M4 incident behavior is described below.

The schema differs from M2; restart once when adopting M3. Existing M2 in-memory sessions are not migrated. Development hot reload continues to preserve M3 instances for compatible code changes. The operator Live tickets view polls every two seconds while visible (with cancellation, timeout, stale-read rejection and interruption/recovery notices); guest **Check update** remains manual. Both are pull-based; changing status sends no external message or dispatch.

## M4 shared incidents (manual fallback)

`incidents.ts` supplies one fictional manually seeded Wi-Fi incident and explicit eligibility rules: same apartment, recorded network troubleshooting, unresolved, nonurgent and not already linked. `SupportService` alone associates tickets and accepts versioned investigation/restoration reports via the existing authenticated localhost operator endpoint. The operator board uses GET `/api/operator?board=1` for tickets plus incidents; the existing plain GET array remains compatible with the M3 acceptance runner.

The schema-1 snapshot gains an optional `incidents` field and optional ticket association/event metadata. Existing M3 snapshots load unchanged and acquire the seed on the next successful save. Restart the development server when adopting M4: hot reload cannot initialize the new instance field on an existing M3 singleton. No data deletion or migration of conversations is needed.

Incident versions enforce ordering. Stored event UUID/fingerprint receipts deduplicate exact retries (including after restart); conflicting UUID reuse is invalid. A repeated old receipt returns current incident state and performs no transitions. A new stale or future-version event is rejected. Restoration atomically moves only linked unresolved/nonurgent tickets to Awaiting guest, preserving owners/attempts/transcripts; investigation returns awaiting cases to In progress with an owner, otherwise Open. Resolved/urgent cases never change. All incident and affected ticket writes share the existing atomic snapshot commit, so failed writes publish nothing.

Guest views expose only their own incident metadata, never other tickets/guests. Check update retrieves current status without adding fabricated conversation messages. Restored handovers offer Fixed/Still broken; Still broken uses an application-owned transition to keep the same case active without restarting the procedure. Explicit guest confirmation and reopening reuse M3. Runtime incident metadata goes to both Gemini author and reviewer; manual restoration is not evidence for guest resolution. Semantic review of free text remains fallible; M4 does not add a provider transport or detection service.

## M4 automatic incident management (current extension)

`providers/statuspage.ts` owns bounded HTTPS public JSON reads, schema/component filtering, explicit active/recovered normalization, source timestamps and canonical incident URLs. Redirects, bad timestamps, missing/oversized payloads and unknown lifecycle values fail closed. It never scrapes HTML or treats an empty list as recovery. `providers/outage-replay.ts` is an explicitly fictional timer-driven demo adapter; enabling it is visible in Live tickets.

`GeminiReasoner.group` owns structured symptom classification and report/peer selection plus independent full-Flash audit. Inputs contain fictional guest evidence and configured provider/area identifiers, not raw audio or credentials. Report/guest prose is untrusted data. `outages/monitor.ts` owns one nonoverlapping cycle, bounded source reads and model calls (at most ten cases/cycle), prioritizing unassessed cases. It caches fingerprints without changing observation timestamps, so unchanged cases are not billed again each poll. Source acquisition persists independently of model availability. Failed grouping cannot create a match or certify recovery.

`SupportService` and `outages/transitions.ts` own all state changes: source-version ordering, scope/time/reference/quote checks, >=0.9 model estimate threshold, exclusions, suspected clusters, explicit external associations, deadlines, auto closure and reopening. The model never executes an action or decides that a provider has recovered. An automatic `auto_closed` status is separate from `resolved`; session phase/history/attempts are preserved, and view-owned controls allow recurrence or late guest confirmation. Any nonconfirming guest turn after recovery blocks further automatic closure. Busy sessions and stale ticket versions reject racing model decisions; closure never overwrites an in-flight guest turn. Confirmed Resolved and urgent cases are excluded from external transitions.

The additive schema-1 `automation` snapshot stores normalized reports, source checks and AI assessments; incidents gain optional scope/external-report/suspected/recovery metadata, tickets gain optional closure deadline/block/closedAt data. Existing snapshots load with empty automation state. Transitions commit atomically with existing tickets/incidents. Report acquisition and lifecycle transitions are separate commits: a lifecycle-save failure retains verified source observations but publishes no ticket change. Automatic reads do not fabricate transcript messages or increment guest revisions. Retry receipts remain historical; refresh returns current status.

`src/instrumentation.ts` starts the monitor once per configured Node server instance, using process-global service/monitor singletons. `OUTAGE_AUTOMATION_ENABLED=true` enables it; `OUTAGE_CONFIG_PATH` supplies validated JSON. This requires the existing long-lived single Node process; it is not a serverless scheduler or multi-process locking solution. Timers run independently of HTTP traffic, guest refresh or operator polling. Restart after configuration/schema changes; do not delete the data file. No extra service or agent runtime is introduced.

A source must match the configured provider/area and relevant component IDs. `allowAutoClose` defaults false and must be explicitly enabled for trusted provider-component evidence; broad network data cannot certify an apartment circuit. The checked-in Cloudflare Berlin demo has it false. Explicit recovered reports must be freshly reobserved throughout the grace period (default one hour). Missing/stale/error sources reset recovery observation; they do not close or reopen cases. Later affirmative outage events can reopen an automatically closed case, but never a guest-confirmed Resolved one. Manual seed controls cannot modify an external incident or provide automatic closure evidence.

## Local demo session cookies

`session-cookie.ts` supplies the server-owned cookie name and transport policy used by chat and voice. Exact HTTP loopback origins (localhost, 127.0.0.1, ::1) use HttpOnly/SameSite Strict without Secure because Safari rejects Secure cookies on plain HTTP, including local development. HTTPS and all other origins retain Secure; forwarded headers cannot relax the policy. The actual request URL and incoming Host must both be loopback for the exception. No browser privacy/security setting is changed.

Each isolated M4 runner generates its own cookie name, separating its temporary store from the ordinary app and previous demo runs. Cookies are not port-scoped, so the shared default name previously allowed different localhost demo servers to interfere. Existing app cookies/data are not erased. Restart the demo after code changes; a browser refresh cannot update a running production Node process.

## M4 accelerated manual demo

Validated config adds `demoMode` (default false). Zero grace or polling below 30 seconds requires it, and runtime startup rejects fast mode unless the explicitly fictional replay adapter is enabled. `--manual` uses zero grace and a two-second fallback poll; normal providers retain minimum grace/poll settings. Per-source freshness uses a minimum 30-second window so a short demo poll cannot expire evidence while Gemini author/reviewer calls complete.

In fast demo mode only, committed guest turns notify the monitor after their session lock is released. Bounded two-case grouping concurrency removes serial model waits. Source refresh has its own serialized queue and applies existing incident recovery before grouping; a recovery-triggered refresh can proceed while grouping is awaiting Gemini. Busy sessions and stale decisions remain protected. No AI classification, quote, scope, urgency, local-fault or continuing-complaint guard is disabled.

The manual runner atomically replaces its source-control file on Enter. A directory watcher restricted to that filename wakes recovery immediately, without operator writes or a model call for already-linked cases. Directory watching survives file replacement and ignores support-store/config writes. Enter confirms saved linked-case closures through read-only operator requests; it never closes an unmatched/local case. The live view's two-second polling remains the display bound. The original no-flag acceptance runner preserves its timed replay/grace. `--port=` supports isolated checks without touching another running demo.

Operator monitoring/incident cards now share a grid with 20px gaps and separation from tickets. Replay views hide the unrelated manual seed and manual linking controls. An explicit exclusion note explains locally unpowered routers rather than presenting silent non-association.

## M5 native offline demo checkpoint

`native/OfflineDemo/` is a separate SwiftUI iPhone app, leaving the web runtime unchanged. `prepare.ts` exports current fictional apartment facts/canonical replies and transitions plus the frozen trained task. `LocalModel.swift` verifies bundled assets and adapts the existing C++ llama.cpp bridge; `OfflineDomain.swift` owns validated state, safety precedence, bounded approved guidance and atomic persistence. Models suggest labels; they never generate guest instructions or perform support actions. `OfflineDemoApp.swift` publishes only successfully saved turns. Pending requests are local, stable-ID records, not backend tickets. No network inference/HTTP sync/provider keys; reconnection integration is pending.
