# Product definition

## Promise

Help the guest resolve a stay problem with minimal reading, minimal repetition, and clear follow-through.

## Users and surface

- Primary: a guest staying in an Arbio-managed apartment.
- Secondary: a support operator receiving an unresolved case.
- M1 is an Arbio-inspired mobile-first guest portal with `My stay` and `Apartment guide`. `Get help` opens a floating agent window over the current portal page, not a separate page.
- `My stay` shows one fictional reservation and Wi-Fi details. `Apartment guide` discloses the same approved apartment instructions used by support. `Get help` contains the existing chat with apartment context.
- My stay automatically welcomes the guest and acknowledges collected keys only when a completed collection event is available. The M1 event is explicitly fictional; it does not establish physical arrival. No arrival question, location permission or notification permission is required.
- Suggested topics change with the apartment's local stay dates: arrival, during stay, departure and after stay. Damage guidance remains available at every phase. Wi-Fi/internet is one topic; only Wi-Fi has an approved procedure. Other suggestions explicitly offer contact guidance without invented instructions or a delivery claim.
- Desktop support floats at the bottom right; mobile uses a nearly full-screen floating panel with a close button. Get help, the persistent launcher and portal issue shortcuts all open the same window. Close or Escape returns focus to the opener and preserves conversation, unsent draft, selected topic and in-flight reply. The underlying portal remains on the same page and can be used while the non-modal window is open.
- Use Arbio's observed public guest-app palette: white, light gray, near-black and dark navy controls, with a lime accent inspired by its artwork. See REFERENCES.md. Use system typography rather than importing its licensed font.
- The stay assistant is **Ramu Kaaka**. Its logo is an original reception bell with subtle eyes and no mouth, using lime and dark navy. The launcher reads `Ask Ramu Kaaka`; the same bell and name appear in the floating chat. A short one-shot press/wobble greets opening, with no sound or repeated bouncing. Respect reduced motion and keep urgent conversations still. No separate avatar or animation step blocks help.
- Clearly label the prototype as independent and fictional. No real Arbio booking, authentication, account or property-management integration exists. No booking/payment flows, native app or unrelated navigation.

## Core guest experience

Restating a Wi-Fi problem while a check is unanswered retains that check and its controls without adding an attempt. Resolved cases that return still reopen their original request. For separate recordings, **Demo controls → New demo conversation** explicitly starts a fresh session while retaining earlier cases/history in the local inbox. It stops voice and clears the current draft after success; it does not reset an existing case or bypass an urgent session.

The guest sees the welcome and suggested help immediately on My stay. Every portal issue shortcut opens the agent under `Get help` with that issue selected. The agent also has a collapsible `Help topics` picker containing all issues, with stay-relevant topics first. Selecting Wi-Fi can start a new approved conversation; an existing chat or draft is preserved. Unsupported topics show honest contact guidance inside the agent. Guests can also type a problem. Gemini understands the conversation and writes natural wording while application code validates the next action and runtime apartment facts. M2 offers Chat with Ramu Kaaka or Talk to Ramu Kaaka. The chosen mode stays active through the conversation, navigation and panel close/reopen. Talk automatically sends finalized speech when the guest pauses, plays the validated reply, then listens for the next turn. Switching to chat stops audio/capture, preserves context and keeps text mode until explicitly changed.

## Non-negotiable communication rules

1. One question OR one actionable instruction per turn.
   - Approved M1 exception: turning device Wi-Fi off and back on is one familiar toggle step with one `Done` reply. Ask whether it worked afterward.
2. Default maximum: 2 short sentences, 35 words. Never sacrifice essential safety guidance to meet the limit.
3. Use buttons for common answers: `Fixed`, `Still broken`, `Get help`.
4. Put extra explanation behind `More details`; never expand it automatically.
5. Acknowledge inconvenience briefly, without repetitive apologies or filler.
6. Ask only for information that changes the next action. Reuse known apartment and session context.
7. No technical terms unless the guest needs them to perform the step; explain those inline.
8. State uncertainty honestly. Never invent apartment details, repair times, or actions taken.
9. Keep voice responses equally brief. Text and voice share the same answer policy.
10. Let the guest ask for more detail or a human at any time.

The word limit is a guardrail, not a quality score. Evaluate usefulness, grounding, and one-step behavior as well. On invalid model output, request a constrained repair or use a short safe fallback; do not blindly truncate instructions.

## Example interaction

Guest: “The Wi-Fi isn't working.”

Agent: “Sorry about that. Can you see the apartment’s Wi-Fi network?”

Buttons: `Yes` / `No` / `Get help`

Guest: “No.”

Agent, only if supported by apartment instructions: “Please check whether the router beside the TV has a power light.”

Buttons: `Light on` / `Light off` / `Get help`

After an approved troubleshooting step:

Agent: “Is the Wi-Fi working now?”

Buttons: `Fixed` / `Still broken` / `Get help`

## Initial scenario

- One fictional apartment, one active demo stay, English, Wi-Fi troubleshooting.
- Fixture includes network details, router location, approved steps, stopping conditions, and support contact guidance.
- Apartment selection is demo context, not authentication.
- Do not expose real credentials or use real guest information.
- Troubleshooting has a configured attempt limit and stops when steps are exhausted; no repeated loops.
- Urgent situations exit ordinary troubleshooting and show appropriate escalation guidance; never pretend a human has been contacted.

## Later features, in order

- M2: Gradium voice input/output with Gemini reasoning (implementation present; see PROGRESS.md for live acceptance).
- Persistent tickets, human handover, and guest-confirmed resolution.
- Shared outage association and restoration follow-up.
- Downloaded guidance, a narrowly trained local model, and reconnection sync.
- M6 SMS cancelled by the user on 2026-11-29; focus on wrapping up and refining the app.
- Optional Vonage 2FA, Tavily research, and Aikido submission preparation.

An external outage report does not establish guest-confirmed resolution. Under the user-authorized M4 extension, trusted recovery can administratively close an eligible case after a grace period; it is labelled Automatically closed, separately from guest-confirmed Resolved. A guest reporting “fixed” updates their own case, not every case linked to the outage.

## Customer outcomes to measure

- Turns and time to resolution; distinguish actual resolution from abandonment.
- Whether guests repeat information or troubleshooting steps.
- Unsupported answers, premature closures, and failed handovers.
- Optional one-tap `Helpful?` feedback after completion.

These are evaluation goals; no performance or satisfaction claims exist yet.

## Challenge alignment

- Arbio: start with guest problem resolution; later add handover and ticket management.
- Gemini: perform substantive reasoning in the running app. Coding assistance or Google hosting alone does not satisfy the supplied brief.
- Gradium: realtime voice integration in milestone 2.
- Distil Labs: train and use a local specialist with held-out evaluation in milestone 5. Hosting the core app does not make it offline-capable.
- Vonage: only claim entry after a complete working 2FA flow exists.
- Tavily/ClickHouse: supplied briefs lack detailed requirements; do not claim eligibility from planned features.

## Out of scope for the first build

Native app packaging, avatars, booking/payment flows, broad travel advice, autonomous compensation or relocation, real property-management integrations, and combining every sponsor API.

## M2 usability refinements

Initial mode selection has two aligned Chat/Talk actions, without showing a composer or quick replies before a choice. In an active conversation, a compact Chat/Talk switch is separate from the voice status and the single primary Pause/Resume control. Optional manual turn completion lives in collapsed Voice controls. Topic shortcuts open chat directly.

Simple greetings receive a warm welcome; they are not unsupported apartment questions. Greetings during troubleshooting preserve the active step, attempts and outcomes. Speech playback failure keeps the conversation in voice mode and resumes capture; transcription/permission errors still pause safely. Audio is unlocked from the guest’s Talk gesture and reused for subsequent replies.

## Conversational control without losing troubleshooting context

Guests can ask for repetition, acknowledge a step, correct a misunderstanding, or say goodbye. These are conversation controls, not proof that a repair succeeded or failed. Interpret the whole utterance: “no, just repeat that” does not mean that an attempted repair failed, and a negated human request does not mean contact the host.

An echoed instruction receives a short clarification about whether it was tried. Repetition reuses the approved wording and sources without recording another attempt/outcome. After handover, earlier guidance may be quoted as history; this does not restart exhausted checks. Confirmed completion of a connection/socket action leads to a separate Wi-Fi resolution question, never immediate resolution.

A goodbye keeps the issue state intact, gives a brief sign-off and stops voice listening after its final reply. Talk again explicitly resumes. Unsupported apartment knowledge still gets honest limits; ordinary conversation controls are not unsupported apartment questions.

## Natural response authoring (M2)

New normal replies, including explicit quick replies, receive Gemini-authored wording. A clear request to repeat the current reply replays its already approved text immediately. The model is not required to choose/copy a canned sentence. It reads history, current issue state, eligible actions and runtime facts. Guests can ask factual questions or have ordinary conversational exchanges without resetting troubleshooting.

Application code still controls facts, action eligibility, buttons, step attempts, stopping conditions and issue transitions. Full generated prose receives a separate semantic review for grounding, correct action, guest evidence, honest claims and one-step behavior before display or speech. A cited source ID is insufficient by itself. One bounded repair is allowed; unsafe/unavailable output falls back safely. This review is model-based and fallible, which must remain explicit in evaluation claims.

Urgent safety wording, initial welcome/UI labels and provider-failure responses stay deterministic. The user-authorized change removes canned wording from the normal response path; it does not permit invented apartment instructions or autonomous support actions.

## M2 safety clarification follow-up

A denied hazard (such as “I do not see any sparks”) is not an emergency report. Understand it in context; a safe-looking socket is not proof that it was switched on or that Wi-Fi works. Clarification may revisit the same approved action without adding an attempt. Actual danger elsewhere in the sentence still stops troubleshooting. A session falsely latched by the old keyword detector can recover on an explicit correction only when the original trigger was itself a denied hazard; confirmed danger remains stopped.

## M2 voice latency review

Keep natural Gemini wording and a separate semantic review. Use a faster author and stronger review/repair roles, with explicit eligible outcomes from application state. Start speaking the approved reply as PCM arrives rather than waiting for the whole audio file. Never display or speak unreviewed model tokens. Preserve interruption, pending steps and shared text/voice history. Measure final transcript → validated reply → first playable audio separately from total audio generation, and report slower repair turns rather than hiding them.

## M3 delivered scope

Human requests, exhausted checks and urgent reports save a ticket and the shared conversation to a local demo support inbox. The guest receives acknowledgment only after the session and ticket are persisted together. The minimal `/operator` view includes guest need, attempted fixes/outcomes, full text/voice history, ownership and status. An operator may report a fix and request confirmation; only the guest can establish guest-confirmed resolution. M4 separately supports administrative automatic closure. A returning problem reopens the same case. Guests use **Check update** for operator status and **It’s fixed now** for confirmation, including before operator intervention.

This inbox represents local demo receipt, not contact with a real host or emergency dispatch. It has a separate localhost-only operator token; real booking/stay authentication is absent. One process/local disk only. Offline queues, shared outages and automatic follow-up remain later milestones. Browser drafts and mode do not survive a full reload; confirmed conversations do.

### M3 side-by-side demo refinement

Keep guest chat and the operator **Live tickets** view visible beside each other. After token entry, the support view hides connection setup and automatically checks for saved changes every two seconds while visible. A prominent status and visible timeline show **Created → Resolved → Open again** on the same ticket. These are display labels for existing persisted states/events, not a new issue lifecycle. Conversation/attempted fixes and optional operator controls remain in disclosures. Read failures retain the last confirmed status and show interrupted updates; no optimistic resolution or reopening is inferred.

## M4 initial manual scope (retained fallback)

The local demo includes one manually seeded Courtyard Wi-Fi outage. An operator explicitly links unresolved, nonurgent tickets with recorded Wi-Fi troubleshooting in that apartment. Generic help requests and other apartments are excluded. Linking preserves the individual issue, conversation and attempts.

Operators report investigation or restoration. Restoration changes affected unresolved cases to Awaiting guest; it never resolves them. Guests use **Check update** to see a short update and, after restoration, **It’s fixed now** or **Still broken**. Confirmation closes only that guest’s case. Still broken keeps their case active without restarting checks. Resolved and urgent cases are excluded from incident-driven transitions. A returning problem reopens the same case.

These fallback reports are manual claims in the demo inbox, not independently verified repairs. Automatic external detection is described below; push notifications, host contact and automatic guest voice announcements remain absent. Shared text/voice turns receive current incident metadata; ordinary speech still requires validated prose. M5 offline support remains separate.

## M4 automatic incident management (supersedes confirmation-only closure)

Gemini interprets each eligible case’s symptoms, compares provider/area/time and external evidence, and proposes a shared-incident association. A second Gemini call reviews that proposal. Application code validates the evidence and executes allowed transitions. Related cases without external evidence form a **suspected** cluster; proximity alone is insufficient, and that cluster cannot establish recovery.

The server reads public Statuspage-compatible incident JSON at a configured interval (default 60 seconds). Provider, service area, apartment and component mappings are server-owned. A component’s investigating/identified/monitoring state remains active; only explicit resolved/postmortem data with a valid resolution timestamp can start recovery. Missing events, unknown sources or stale updates never imply healthy service. The initial live integration is Cloudflare’s public network status, including its verified Berlin component, not a claim that Cloudflare is the apartment’s residential ISP. This broad demo mapping has automatic closure disabled. An explicit fictional replay makes the complete lifecycle reproducible.

For a trusted component mapping with automatic closure enabled, recovery puts affected eligible requests in Awaiting guest and starts a one-hour grace period. The guest sees concise notice of the deadline on Check update, with Fixed/Still broken controls. If fresh recovery evidence persists through the grace period and the guest has not returned with a continuing issue, application code closes the case **automatically**. No guest/operator action is required to advance the background process. Closure is labelled **Automatically closed after provider-reported recovery**, never “you confirmed it’s fixed.” Fixed still resolves only the confirming guest’s request. A returning problem reopens its original case and blocks further automatic closure of that case.

Urgent cases, locally unpowered routers, weak/unrelated evidence, reported continuing problems and confirmed Resolved cases are excluded from automatic closure. Any nonconfirming guest turn after recovery conservatively blocks automatic closure. Source failures pause closure; fresh recovery must be observed for a new grace period after a source gap. No detection or recovery signal proves an individual device’s Wi-Fi is working. No real host dispatch, push notification, automatic voice announcement or M5 offline behavior is added.

## M4 fast manual demo refinement

The user-authorized manual demo starts AI grouping immediately when a guest case is saved and processes two independent cases concurrently. The fictional provider recovery control (Enter) has zero grace: eligible linked cases become Automatically closed in the same recovery pass. Only the live view's two-second read interval can delay display. Normal provider monitoring retains its configured polling/grace rules.

The operator view places tickets inside their confirmed shared-incident panel, with a linked-request count, member references and matching incident badges. Unlinked requests remain separate. Individual status/history and controls remain available inside each ticket; closure or reopening does not hide its group membership. This is visual grouping, preserving independent guest cases.

An unpowered router remains a local problem, and the operator view explicitly explains why it was not linked. For the broadband-outage demo, report devices connected to Wi-Fi with no internet, then choose Get help after the first assistant reply. The replay hides the original manual seed and manual linking controls so they cannot be confused with automatic external matching. The monitoring and shared-incident sections have a consistent 20px gap.

## M5 native offline Wi-Fi checkpoint

User authorized the current trained model for a time-limited native iPhone demo, with retraining deferred. Separate Ramu Kaaka SwiftUI app bundles the fictional apartment guide, model and trained adapter; free text is classified on-device and application-owned replies/state/safety checks remain authoritative. Conversation/drafts and pending local handover survive relaunch. Pending requests are explicitly not received by support. This checkpoint does not implement native online voice, real host delivery or backend reconnection sync; those remain full-M5 work.

## M5 selected emergency scenario

User rejected Wi-Fi/access/hot-water examples and approved an arrival-time flooding story: no mobile data, water leaking under a sink, saved fictional emergency guide, safety assessment, exact reference match, one approved containment action, and guest-confirmed stopped flow. Current native default is this controlled fictional water-leak flow; previous Wi-Fi history is preserved. Contained never means plumbing repaired, and the local report is never presented as received. Real property valve instructions have not been supplied/verified.

## Trinity refinement — 2026-11-29

The assistant entry now presents **Trinity**: Ramu Kaaka, Stayce and Groot as three glowing voice choices in a triangle, with the reception bell in the middle. These share the same validated support service and conversation. Voice selection changes online synthesis, not troubleshooting rules. Glows settle after a brief greeting and respect reduced motion. The native offline demo has the matching triangle and selected assistant name; speech remains unavailable there. This supersedes the single-bell launcher/no-avatar visual scope above. M6 SMS is cancelled; M5's recorded unfinished work remains unfinished.

Trinity glow update (2026-11-29): user explicitly requested live animated glow, superseding the finite attention animation. Bell and assistant halos now pulse continuously; reduced-motion mode retains a steady glow.

## Groot expressive speech refinement

Selecting Groot in the web app speaks only “I am Groot” for ordinary replies. The validated support reply remains visible in full; support state, reasoning and actions are unchanged. Questions/resolution checks use a rising pattern, instructions a firm falling pattern, resolved cases a bright faster pattern, handover/fallback a quieter slower reassurance pattern, and farewell a long falling pattern. Welcome and uncertainty have separate patterns. Urgent safety replies speak their actual approved words even with Groot selected. A short notice explains the mode.

These are designed sound conventions, not a language that conveys exact repair instructions. Gradium uses the configured server-only `GRADIUM_VOICE_ID_GROOT`, punctuation, deterministic sampling and documented speed guidance. Application PCM resampling adds pronounced multi-point pitch movement, time-varying emphasis and changes duration with pitch; audible speech is isolated from leading/trailing silence before shaping. gain and fades shape loudness. No independent pitch/duration precision or listener comprehension is claimed. Only Groot audio buffers the short phrase before shaping; other voices retain streaming playback. Native offline speech remains absent.

### Per-response Groot meaning and emotion

Supersedes reply-kind selection as the normal delivery path: the voice route asks Gemini to direct each already-approved response using its actual words and up to four earlier conversation turns. It infers the assistant’s appropriate emotional stance, not merely the guest’s mood or sentence syntax, and returns a bounded emotion, four-point pitch/emphasis curves, speed guidance and gain. Two questions can therefore have different performances; even the same emotion can have different continuous contours.

This additional call never authors support text or actions and has a four-second timeout. On analysis failure, use the previous deterministic category pattern; urgent safety replies bypass analysis and retain normal words. Output is strictly schema-validated before synthesis/processing. Acoustic recognizability and semantic interpretation remain fallible, and there is additional voice latency. No universal meaning translation, exact independent pitch/time control or offline speech is claimed.

## Voice chat decluttering — 2026-11-29

Show live recognized speech as one guest bubble inside the existing conversation, not a separate transcript area in the footer. Replace it with the normal confirmed guest message after sending; never display both a transcript and pending duplicate. Preserve the draft when switching to text. Keep only voice status and Pause/Resume prominent. Group Hear reply and available Done speaking under collapsed Voice controls (Audio controls in text mode), with wrapping, 12px gaps and separation from the composer. No change to voice providers or support actions.

## Trinity edge trails — 2026-11-29

The web launcher adds three colored light trails following the triangle perimeter, one starting from each assistant vertex (lime Ramu, purple Stayce, green Groot). Continuous 3-second loops with broad colored halos, bright cores and white moving heads draw attention without blocking assistant/bell clicks. Compact chat selection stays unchanged. Reduced-motion and still mode show a static subdued edge instead. Native triangle behavior is unchanged by this web refinement.

### Solid traveling triangle lines for Safari

Superseding the glow/dash versions, move three solid 5px colored line segments with 9px white borders directly along the physical triangle edges on a 3.6-second circuit. JavaScript animation frames update path coordinates; no normalized pathLength, dash-offset animation, blur or filter is required for the lines. Render above existing halos, masking assistant circles/name so controls remain legible and clickable. Reduced-motion/still mode shows stationary segments; hidden documents pause animation. Native UI unchanged.
