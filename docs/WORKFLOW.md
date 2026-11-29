# Workflow

## Guest flow

This diagram shows the target flow. M2 adds online voice; M3 now adds persistent local demo tickets; M4 adds AI grouping, external incident monitoring and administrative automatic closure; offline handling arrives later; see PLAN.md.

```mermaid
flowchart TD
    PORTAL[My stay welcome and suggestions or Apartment guide] --> A[Open floating Get help over the portal]
    A --> B[Type a problem or use voice]
    B --> C{Connection available?}
    C -->|Yes| D[Gemini authors a reply using runtime apartment guidance]
    C -->|No, offline pack available| E[Local model selects approved guidance]
    C -->|No pack available| F[Show saved contacts and connectivity status]
    D --> G{Urgent or needs a human?}
    E --> G
    G -->|No| H[One short question or action]
    H --> I[Guest replies or tries the step]
    I --> J{Guest confirms fixed?}
    J -->|Yes| K[Mark issue resolved]
    J -->|No, steps remain| G
    J -->|No, steps exhausted| L[Prepare handover]
    G -->|Yes| L
    L --> M{Connected?}
    M -->|Yes| N[Send ticket with context]
    M -->|No| O[Save request as pending locally]
    O -->|Connection returns| N
    N --> P[Confirm support received it]
    P --> Q[Track updates or related outage]
    Q --> R{Guest reports fixed?}
    R -->|Yes| S[Resolve guest ticket]
    R -->|No| Q
```

Urgent offline cases also show available emergency/contact guidance immediately. A pending request is never presented as received support. “Resolved” is local until the server acknowledges it when disconnected.

M1 portal navigation shares one support session. Opening `Get help` starts loading a floating chat over the current page. Switching between My stay and Apartment guide does not close or reset it. Close or Escape hides the mounted chat and returns focus to its opener; reopening through the launcher restores it. Drafts and pending replies remain intact, and replies do not move focus from the portal into a hidden window. The guide and support details read the same fictional apartment fixture.

The persistent launcher is labelled `Ask Ramu Kaaka`. The bell depresses on activation and gives one brief greeting in the header after the conversation loads. Opening is immediate and does not wait for the animation. Reduced-motion preferences disable the press/wobble, urgent sessions suppress the greeting, and loading remains visible text/dots without mascot looping or sound.

My stay needs no arrival confirmation. The page uses a server-supplied clock and apartment-timezone stay dates to select suggestions; opening/reloading the page refreshes the phase. Only a completed, nonfuture fictional collection event enables the key-collection message. Every portal issue opens Get help. The agent's `Help topics` picker also offers the complete topic list with stay-relevant issues first. Selecting Wi-Fi can start the offered Wi-Fi quick reply only for a new session (revision zero); loaded conversations and drafts are preserved. Unsupported topics show contact guidance inside the agent, without sending to Gemini or the host. Opening the agent still loads its session through the normal GET endpoint.

## Online voice path

```mermaid
flowchart LR
    A[Guest speech] --> B[Gradium transcription]
    B --> C[Shared support session]
    C --> D[Gemini authors a contextual reply and structured action/fact references]
    D --> V[Validate references, action eligibility and guest evidence]
    V --> R[Separate semantic review of full prose]
    R --> E[Approve or one bounded repair then safe fallback]
    E --> F[Visible chat reply]
    E --> G[Gradium speech]
```

M2 begins with Chat or Talk. In Talk mode: speech → Gradium pause detection → finalized transcript → shared chat send → spoken reply → automatic listening for the next turn. Done speaking can also finish a turn. Switch to chat stops voice, preserves the transcript draft and keeps text selected until the guest explicitly switches back. Pause voice/Stop audio pauses the loop without changing mode; Resume talking continues it. Playback failures show a notice and return to listening rather than pausing the conversation. Closing/hiding the panel stops microphone/playback, while an in-flight chat turn can complete. Speech recognition and generation need connectivity for this path. Offline text is the first offline deliverable; offline speech is a separate deferred feature.

Conversational controls do not advance the issue lifecycle. A repeated instruction asks whether it was tried; a repeat request replays approved guidance without another attempt. An acknowledgment gives the guest time. Goodbye produces a short sign-off, then stops automatic listening. Talk again resumes the same unresolved issue. Earlier guidance quoted after handover does not resume exhausted equipment checks.

## Trinity refinement

Choose Ramu Kaaka, Stayce or Groot → ring the central bell → use the existing shared Chat/Talk flow. Selection before opening does not request microphone access. In-panel voice changes stop audio and require Resume talking; history and drafts remain intact. The three glows animate briefly, then settle; reduced motion suppresses animation. Native offline selection is visual and does not enable speech.

M6 SMS was cancelled by the user on 2026-11-29.

## Issue lifecycle

| State | Meaning |
|---|---|
| Troubleshooting | Guest is trying approved steps. |
| Ready for handover | Context is assembled; nothing has been sent yet. |
| Pending sync | Request or update is saved on this device. |
| Open | Server confirms the ticket exists. |
| In progress | A support owner is working on it. |
| Awaiting guest confirmation | A fix or restoration was reported, but resolution is unconfirmed. |
| Resolved | Guest confirms the issue is fixed, and the authoritative store records it. |
| Automatically closed | A trusted provider reports recovery and the grace period expires with fresh evidence and no continuing complaint; guest confirmation is absent. |

Connectivity/delivery status is tracked separately from issue status in implementation. Repeated submissions or sync retries must not duplicate tickets. If the problem returns, reopen the existing issue where appropriate.

## Build workflow

```mermaid
flowchart LR
    A[Select next milestone] --> B[Confirm scope and acceptance checks]
    B --> C[Implement one feature]
    C --> D[Run unit tests and project checks]
    D --> E[Exercise the guest flow]
    E --> F[Update progress with evidence]
    F --> G[Present milestone for user review]
    G --> H[Incorporate feedback]
    H --> A
```

Do not start the next milestone before the current review checkpoint. A milestone is complete only when acceptance checks pass; document unavailable credentials or other unverified integrations explicitly.

## M3 review flow

Unresolved Wi-Fi → persist ticket plus history → acknowledge local demo inbox receipt → `/operator` reads context → guest confirms fixed → persist Resolved → operator refresh sees resolution. No external host contact is implied. Guest confirmation is allowed before assignment. Recurrence reopens the same issue; attempted checks remain recorded. Operator ownership requires a name; Open must become In progress before Awaiting guest. Reported fixes never close the case.

Guest updates are retrieved on explicit refresh. The operator Live tickets view checks every two seconds while visible, displaying saved Created → Resolved → Open again transitions for a side-by-side demo; failed reads retain the last confirmed status with an interruption notice. A failed save leaves the previous authoritative state intact and the request unconfirmed. Retry reuses its request ID; restart preserves the receipt. Urgent failures still show emergency guidance and explicitly say the request was not saved. Offline storage/sync and outage association are not implemented in M3.

## M4 review flow

Two separate fictional guest sessions → each reports Wi-Fi and requests help → operator links each eligible case to Shared Wi-Fi outage → guest Check update shows investigation → operator Report restoration → each unresolved case becomes Awaiting guest → guest Check update asks whether Wi-Fi works. One guest confirms fixed; only their case resolves. The other guest can select Still broken and stays active with the same history and attempts. A new investigation/reactivation does not reopen resolved cases; only the guest can reopen their own case.

Incident reports and all affected ticket updates commit together. Version checks reject stale/out-of-order reports; an event ID deduplicates retries across restart. Failed persistence acknowledges nothing. Guest updates remain manual pulls and operator reads retain the existing visible-tab polling. No notification/delivery integration or M5 queue is implied.

## M4 automatic flow (current extension)

Server startup → poll configured provider JSON → normalize explicit source events → Gemini interprets case symptoms and selects supplied incident/peer → independent Gemini audit → code validates IDs/scope/time/evidence/version → persist association → source reports explicit recovery → persist Awaiting guest/deadline → background polling retains fresh recovery through grace period → persist Automatically closed. Guest Check update only reads this process; it does not advance it. The operator view polls the saved result and explains the AI grouping.

A peer-only match creates a suspected cluster and cannot start closure. Empty/failed/malformed/stale feeds are unknown; they cannot resolve a case. A source gap resets the recovery observation period. A continuing guest turn blocks automatic closure, and Problem returned reopens the same case. Fixed follows the existing guest-confirmed resolution path. Urgent/confirmed cases are never closed/reopened by a shared incident. Manual controls remain available only for the original manual incident, which cannot supply automatic closure evidence.

### Fast manual demo timing

Manual demo only: saved guest case → immediate grouping wakeup (two-case concurrency) → confirmed external association → Enter atomically updates the fictional source → file watcher triggers source refresh → same-pass automatic closure for eligible linked cases. Source recovery runs independently of in-flight grouping, so a slow model turn cannot hold up already-linked recovery. Local-power/urgent/continuing-problem cases remain open, with operator-visible exclusions. Live ticket reads remain every two seconds. The original scripted acceptance runner and real-feed grace rules remain unchanged.

## M5 native offline checkpoint

Open installed Ramu Kaaka → verify bundled model/adapter → load saved chat/guide → free text runs trained native classifier → application safety/output/state checks → one approved question/action → atomic local save → display confirmation. Completed action leads to a separate resolution question. Handover saves one stable-ID request with the conversation and attempts, labelled not received by support. App relaunch retains that state. Interface connectivity never fabricates a support receipt; backend reconnect sync remains outside this time-limited checkpoint.

## Current native flooding demo

Free-text water report → local classifier → application safety question → explicit clear/dry confirmation → saved fictional valve reference → local interpretation of found valve → explicit exact-match confirmation → one canonical fictional shutoff instruction → action-completion interpretation → separate flow check → guest-confirmed stopped water → Contained plus local pending report. Wet electrics, uncertain/unsafe access or mismatch stop physical instructions. Support receipt remains absent. A model label alone never authorizes equipment identity or safe access.

Trinity glow update (2026-11-29): user explicitly requested live animated glow, superseding the finite attention animation. Bell and assistant halos now pulse continuously; reduced-motion mode retains a steady glow.
