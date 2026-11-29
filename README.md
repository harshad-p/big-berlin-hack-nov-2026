# Guest support copilot

A mobile-first Arbio-inspired guest portal for the Arbio challenge, with My stay, an apartment guide, and **Trinity**—Ramu Kaaka, Stayce and Groot—around a central reception bell, opening one shared floating chat. Independent prototype with fictional stay data; no integration into Arbio's actual app. M2 adds online Gradium voice; M3 adds persistent local tickets and a demo operator inbox. A separate native offline demo is included; SMS is cancelled.

**Core rule: one question or one action at a time.**

## Project documents

- [Product and UX](docs/PRODUCT.md): users, scope, reply rules, examples.
- [Workflow](docs/WORKFLOW.md): guest flow and delivery process.
- [Architecture](docs/ARCHITECTURE.md): modules, state, and provider boundaries.
- [Milestones and tests](docs/PLAN.md): implementation order and acceptance criteria.
- [Progress](docs/PROGRESS.md): current milestone, decisions, and verification evidence.
- [Integration references](docs/REFERENCES.md): Gradium docs, examples, redemption link, and Phonon scope decision.
- [Contributor instructions](AGENTS.md): rules for future coding work.

The challenge briefs remain in `challenges/` and `side-challenges/`.

## Run locally

Requires Node.js 22.12+ (Node.js 24 LTS recommended) and npm.

```sh
npm ci
cp .env.example .env.local
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env.local` using a model available to your Google AI Studio account that supports structured JSON output. Keep both variables server-side; never prefix the key with `NEXT_PUBLIC_`. Restart the server after changing configuration.

```sh
npm run dev
```

Open [the local app](http://127.0.0.1:3000). Start on **My stay**, open **Apartment guide** for approved instructions, or select **Get help** to chat. Type “The apartment Wi-Fi won’t connect” to exercise Gemini, or use quick replies for approved steps with authored wording and a safe fallback if the provider is unavailable. With missing credentials, free text returns a safe fallback; urgent and human-help requests still work.

Get help and the bottom-right launcher open a floating chat over the current portal page. Close it with the close button or Escape; reopening preserves your draft, topic and conversation. You can keep using the portal behind it. On mobile the panel nearly fills the screen. Restart an already-running development server after procedure/server changes: its in-memory service can retain older code across hot reloads. M3 sessions and tickets survive restarts using the same data file; the M2-to-M3 session schema change requires one restart. Old M2 temporary conversations are not migrated. Do not overwrite an existing `.env.local` when setting up again.

The assistant is **Ramu Kaaka**. Tap **Ask Ramu Kaaka** on the reception-bell launcher to open it. The same small bell with subtle eyes appears in the header and gives one brief press/wobble greeting. There is no sound or repeated bouncing; reduced-motion preferences disable motion and urgent sessions stay still. The portal retains its Arbio-inspired identity.

My stay now opens with an automatic welcome and a clearly simulated key-collection acknowledgement, without asking you to confirm arrival. Suggested topics change with the Berlin stay date: arrival-day help, issues during the stay, departure questions, and after-stay help. Only Wi-Fi offers troubleshooting; other topics show honest contact guidance and send no requests. Damage remains available in every phase. Opening/reloading the page refreshes the date context; there is no location tracking, phone notification or real key-collection integration.

Issue shortcuts stay on My stay and open the agent under **Get help**. Inside the agent, expand **Help topics** for all issues, including topics outside the current stay phase. Unsupported-topic guidance appears there; it sends no message to Gemini or the host. Selecting a topic preserves an existing chat and draft.

Click **Wi-Fi won’t connect** to start the approved flow in one click when first opening a new chat. Existing conversations resume rather than restart. To demo other phases, adjust `arrivalDate`, `departureDate` and the fictional `keyCollection.collectedAt` in `src/lib/support/apartment.ts`, keep the display dates consistent, and restart the server. The unit tests cover every phase without changing your system clock.

## M2 voice

Set `GRADIUM_API_KEY` in `.env.local`, then fill `GRADIUM_VOICE_ID_RAMU_KAAKA`, `GRADIUM_VOICE_ID_STAYCE` and `GRADIUM_VOICE_ID_GROOT` with voices available in your Gradium account. Choose a voice in the Trinity triangle and ring the bell. All three use the same conversation and approved support logic. Unconfigured Stayce/Groot audio shows the existing honest playback notice; text remains usable. Ramu retains `GRADIUM_VOICE_ID` as a legacy fallback. The default is the English voice `Bla6SbVMczYnOhfK` from the official REST example, not a custom Ramu Kaaka voice. Restart the server. Keys stay on the server; the browser receives a fresh single-use token per transcription connection.

Choose **Chat with Ramu Kaaka** or **Talk to Ramu Kaaka** on My stay or in the apartment guide. Ask Ramu Kaaka/Get help also offers both choices on first opening. The selected mode remains active through replies, portal navigation and closing/reopening the panel. A fresh page load offers the choice again unless opened through a direct Chat/Talk fallback URL.

In Talk mode, allow microphone access once and speak normally. Gradium detects the pause at the end of your turn; the finalized transcript is sent automatically through the same chat session. The validated reply appears in chat and plays aloud, then listening resumes automatically. Optional **Done speaking** is inside the collapsed Voice controls menu. Each recording is limited to 60 seconds and 1,000 message characters; speech does not record while the assistant is replying.

**Chat** in the mode switch stops the microphone/audio immediately and keeps the transcript as a draft. Chat stays selected until you explicitly choose **Talk** in the mode switch or a Talk entry. **Pause voice** / **Stop audio** pauses the voice conversation; **Resume talking** continues it without selecting the mode again. Silence, denied permission or a transcription failure pauses voice rather than repeatedly requesting access. Output-audio failure shows a short notice and continues listening. The Talk click unlocks a reusable Web Audio context before network requests; **Enable audio** can restore sound if the browser later suspends it. Closing the panel releases audio; reopening resumes the selected mode. Hiding the browser tab pauses voice until Resume talking. History, attempted checks and retry IDs remain shared. An unconfirmed chat send uses the existing Retry action.

Voice requires connectivity, browser microphone permission and AudioWorklet support. Microphone access works on localhost or HTTPS. This unauthenticated prototype restricts `/api/voice` to same-origin localhost requests, with a valid existing chat cookie and 12 provider requests per session per minute. A session cookie is not stay authentication: add real authorization before enabling hosted voice. No raw audio is saved by this app; audio goes to Gradium for processing. Only assistant messages from the server-owned conversation can be synthesized.

Run `npm run check:voice` separately to use live provider quota. It generates fictional Wi-Fi speech with Gradium, transcribes two turns, sends each through the real Gemini support service, synthesizes both validated replies and continues by text. The safe report is `docs/verification/m2-voice.json`; no raw audio is saved. This checks provider integration, not physical microphone capture, audible playback or browser interruption.

Use `npm run check:voice -- --vad` to verify automatic Gradium pause detection with generated PCM speech plus silence. It writes `docs/verification/m2-voice-vad.json`, retaining the earlier explicit-EOS report.

Manual acceptance (not part of `npm test`):

1. Choose Talk → speak a fictional Wi-Fi issue → pause → hear the grounded reply → continue speaking without selecting the microphone again. Then **Switch to chat** and finish using the same chat. Verify steps do not repeat.
2. During speech preparation and playback, select **Stop audio**; confirm silence and retained reply. Start another recording to interrupt playback, then cancel with **Switch to chat**.
3. Deny microphone permission; verify the short fallback and that typing still works. Close/reopen during capture and while waiting for a reply; verify recording stops and draft/history remain.
4. Disable or misconfigure Gradium; verify an honest voice fallback without a lost chat. Test on the intended phone as well as desktop.

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Unit tests use deterministic fakes and block network access. Run the real-provider check separately after setting credentials:

```sh
npm run smoke:gemini
```

The smoke check sends fictional Wi-Fi text to Gemini and verifies an eligible grounded response. A successful mocked test run does **not** verify the live integration. See [progress evidence](docs/PROGRESS.md) for actual results and the outstanding review checkpoint.

Run the separate live multi-turn scenarios explicitly (uses API quota):

```sh
npm run check:gemini
# Focused recheck, saved to a separate report:
npm run check:gemini -- --scenario=exhausted-checks
```

This exercises the real Gemini adapter and support service with fictional conversations, including one deliberately invalid test key to check API rejection and recovery. It does not change your configured key. Reports in `docs/verification/` record guest-visible replies, routes, timings and safe HTTP status/error categories; they contain no credentials or raw model output. These checks are separate from `npm test` and do not automate the browser.

## Milestone 1 behavior

- Arbio-inspired responsive portal: My stay with fictional reservation details and password disclosure, Apartment guide from shared approved sources, and Get help with English text chat.
- Quick replies, loading/retry states, optional apartment details, and conversation/draft preservation across portal navigation.
- One fictional stay with approved Wi-Fi checks. No real guest data or credentials.
- Gemini reads the conversation and writes each normal reply naturally, including quick-reply responses. It proposes a structured intent/action and declares runtime facts; a separate review checks the actual prose. Application code owns allowed actions, fact/source mapping, buttons, attempts and state transitions. There is no exact-sentence matching for normal replies.
- Explicit application state tracks attempted steps, outcomes, stopping conditions, guest confirmation, and human-help requests. Explicit quick replies enforce their validated intent and receive authored wording; safe deterministic text remains available if the provider fails. Exhausted checks stop; a returning problem offers human contact without restarting attempted steps.
- Individual model calls time out after 12 seconds; authoring, review and at most one semantic repair share a 24-second total budget. There are no transport retries. Gemini 3/4 models retain low thinking. The default latency profile uses `gemini-3.5-flash-lite` for normal authoring and separate `gemini-3.6-flash` review/repair calls. Override these server-only roles with `GEMINI_MODEL`, `GEMINI_REVIEW_MODEL` and `GEMINI_REPAIR_MODEL`. “Try again” retries interpretation without discarding the active procedure. Unconfirmed HTTP sends reuse the same request ID to avoid duplicate turns.

Simple greetings such as “Hello Ramu Kaaka” get a welcome, without an unsupported-topic or host-contact response. During troubleshooting, greeting does not reset the active step or add another attempt. A greeting followed by a problem still uses normal issue interpretation. Repeating an instruction asks whether you tried it rather than assuming success/failure. Requests such as “no, just tell me what you said earlier” repeat approved guidance without moving the repair forward. “Okay bye” gives a sign-off and ends automatic listening after playback; **Talk again** resumes the same unresolved conversation. Earlier instructions can also be quoted after handover without restarting exhausted checks.

Run `npm run check:conversation` for the separate live Gemini semantic regression suite. It checks the reported echo/repeat/goodbye sequence, negated human requests, paraphrases and contextual yes/not-yet answers. Its credential-free report is `docs/verification/m2-conversation-controls.json`; unit tests never call providers.

## M3 tickets and operator review

1. Set `OPERATOR_TOKEN` in `.env.local` to a random secret of at least 24 characters; restart the server. Never put it in a URL or client configuration. Without it the inbox API is disabled.
2. In Chat or Talk, troubleshoot Wi-Fi and choose **Get help**, or exhaust the approved steps. Only a successful save acknowledges the request. The complete conversation and attempted checks are included.
3. Put guest chat and `/operator` beside each other in two browser panes/windows on the same localhost server. Enter the configured token and **Connect support view**. The token form disappears; the live view checks for saved changes every two seconds while visible.
4. For the demo, choose **Get help** in guest chat: the support view automatically shows **Created**. Choose **It’s fixed now**: it changes to **Resolved**. Choose **Problem returned**: the same ticket changes to **Open again**. The visible timeline retains all three transitions; no operator refresh is needed.
5. Optional **Operator controls** contain the owner name, **Take ownership** and **Ask for confirmation**. These move to In progress / Awaiting guest; only guest confirmation resolves the issue. The guest uses **Check update** to retrieve operator status. Conversation/attempted fixes remain available in a disclosure.
6. Restart using the same data path and browser cookie: ticket, transcript, attempts and retry receipts survive. `node --import tsx scripts/check-tickets.ts` repeats the production HTTP acceptance flow using temporary fictional data with providers disabled (build first; uses port 3213).

Storage is atomic local JSON for one Node process on a local disk, not serverless/cluster storage. Do not run two servers against the same file. Back up that file for demos; deleting it removes saved history. The operator secret protects the localhost demo inbox, not a real support login. Session IDs are demo access capabilities, not verified booking/stay authentication. Guest updates use explicit refresh; background automation is described below; the support view polls every two seconds while visible, retains the last confirmed status on failure and retries automatically; no notifications, real staff messaging or offline queue is included. Browser drafts/mode remain in memory. Urgent sessions keep safety guidance and remain stopped; operator status updates cannot clear an emergency.

## Current limits

M2 implementation is ready for review with automated checks. Live Gradium two-turn verification passed with generated fictional speech; real browser playback completion is verified; full physical microphone/phone audibility checks remain pending; see PROGRESS.md. M3 tickets and the local operator view are implemented; see PROGRESS.md for review evidence.

Sessions and tickets persist together in `.data/support.json` (override with server-only `SUPPORT_DATA_PATH`). Ticket-linked sessions are retained; other sessions expire after an hour idle. The HttpOnly session capability cookie lasts 30 days after opening the chat; losing it creates a separate session and does not grant access to an existing request. Limits: 500 active sessions, 100 turns per session, 1,000 characters per guest message. This is a local demo, not an authenticated stay portal or a deployment-ready multi-instance service.

Requests are saved to a **local demo inbox**, acknowledged only after persistence; no host is contacted or help dispatched. M4 includes a manual demo outage plus configurable public-feed detection, AI grouping and administrative automatic closure. Offline support and SMS remain later work. The fictional apartment has no working host contact; the demo directs guests to the host contact in their booking confirmation. Urgent guidance is a conservative keyword route with deterministic safety wording, not a comprehensive emergency detection system.

## Gemini API reference

The server adapter uses Google’s [generateContent REST endpoint](https://ai.google.dev/api/generate-content) with [structured JSON output](https://ai.google.dev/gemini-api/docs/structured-output). The key is sent in a server request header and is never returned to the browser or logged.

## Natural replies and validation

`npm run check:natural` verifies live Gemini authoring AND independent review against the production service. It checks rapport, Wi-Fi troubleshooting, factual questions, missing checkout information, repeats, goodbyes, return to the same issue and explicit guest confirmation. It also submits deliberately false/unsafe fictional drafts directly to the real reviewer: wrong router location/password, dispatch promises, resets and unsupported resolution claims. Evidence is saved to `docs/verification/m2-natural-conversations.json`; it never runs inside `npm test`.

`npm run check:voice -- --vad --natural` checks Gradium-generated fictional speech → Gradium STT/VAD → natural Gemini reply/review → Gradium TTS, then continues by text. It preserves earlier reports and writes `m2-voice-natural.json`. This is not a physical phone/microphone/audibility test.

The app validates action/reference structure in code and the meaning of the prose through a separate model review; semantic review is fallible, so this is not a mathematical guarantee of factual correctness. Unsafe/invalid drafts are withheld, repaired at most once and otherwise replaced by safe fallback text. Initial welcome/UI copy, urgent guidance and provider-failure fallbacks remain prewritten. The additional review costs a model call and adds latency. M3 application code separately saves and acknowledges handovers after validated transitions; models cannot execute ticket actions.

M2 safety/latency regression: `node --env-file-if-exists=.env.local --import tsx scripts/check-safety-conversation.ts` checks the reported socket-safety exchange, immediate approved-reply repetition, explicit completion and mixed real danger. It writes `docs/verification/m2-safety-conversation.json`, including per-call timings. Repetition avoids another writer/reviewer round trip; novel replies still incur both calls. This check sends fictional text through the shared voice/text service, without a physical audio test.

Voice latency: `/api/voice` streams signed little-endian mono PCM at 48 kHz from Gradium for an already approved assistant message. The browser queues chunks in the gesture-unlocked Web Audio context without waiting for the entire file. It resumes listening only after both stream completion and queued playback completion. Stop/Switch to chat cancels the reader and all scheduled audio.

Run `npm run check:voice -- --vad --natural --latency` for generated fictional speech → Gradium STT → validated Gemini → streamed PCM, followed by text in the same session. `m2-voice-latency.json` reports final-transcript-to-first-audio and full-generation times separately. These measurements exclude microphone capture/turn detection and are not a phone audibility check. Rejected drafts still require repair/review and can take longer; model/network latency is not guaranteed.

## M4 manual outage fallback review

1. Restart the server to load M4 with the same data path. Use two separate browser profiles for two fictional guest sessions. In each, choose Wi-Fi and then Get help.
2. Connect `/operator`. Choose **Link Wi-Fi outage** on each eligible ticket. Only unresolved nonurgent cases with recorded Wi-Fi checks in the Courtyard apartment qualify; a generic Get help alone does not.
3. Guest **Check update** shows a concise investigation update. Operator **Report restoration** changes affected unresolved cases to Awaiting guest, without resolving any case.
4. Each guest selects **Check update**, then **It’s fixed now** or **Still broken**. Confirmation resolves only their own case. Still broken keeps that case active; attempted checks and conversation remain intact. **Report outage again** can resume investigation without reopening resolved cases.
5. `node --import tsx scripts/check-outages.ts` repeats the production HTTP acceptance flow with two isolated fictional sessions and providers disabled (build first; port 3214). Evidence: `docs/verification/m4-outages-http.json`.

Incident reports are manual demo claims, not independent detection or verified repairs. Guests retrieve updates explicitly; there is no push notification or automatic voice announcement. Existing M3 files upgrade additively on the next save. M4 stops for review before M5; offline and training work is unchanged.

## M4 automatic incident management

For a **manual browser test**, run `npm run build` once, then `npm run demo:m4`. After a code update, stop the old demo first, rebuild and restart; reload both guest windows. This starts an empty isolated demo on port 3215; it creates no guest cases and does not reopen anything for you.

1. Open `http://127.0.0.1:3215` in a normal window and a private window for two distinct guests. In each, choose Chat and report: “My phone and laptop connect to Wi-Fi, but no websites load.” Then choose **Get help immediately after the first reply**; do not report Light off unless you intend to test a separate local router fault.
2. Open `http://127.0.0.1:3215/operator`, connect with disposable token `isolated-m4-automation-demo-token`, and wait a few seconds for AI to link the two cases. Do not use Link Wi-Fi outage or Report restoration.
3. In the terminal running `npm run demo:m4`, press Enter once to simulate the external provider reporting recovery. Until that point, the outage stays active regardless of how long setup takes.
4. Leave the guest chats unanswered. Enter immediately reports recovery and closes already-linked eligible cases, with no demo grace period. The live view shows the saved result within two seconds. Cases excluded as local faults stay open; their reason is visible on the ticket.
5. In one guest chat, choose Check update, then Problem returned. Only that case should show Open again, with the same reference/history. The other remains Automatically closed.
6. Press Enter again in the terminal, or Ctrl-C, to stop and remove the isolated demo data. The source is a labelled fictional replay; Gemini grouping is real and uses quota.


M4 now adds Gemini symptom classification and incident matching, independent AI review, public outage/recovery ingestion, and administrative automatic closure. Suspected peer clusters are labelled separately from externally reported incidents. **Automatically closed** is distinct from guest-confirmed **Resolved**; continuing problems keep their case open and can reopen the same request.

For the public feed, set these server-only values in `.env.local`, then restart:

```dotenv
OUTAGE_AUTOMATION_ENABLED=true
OUTAGE_CONFIG_PATH=config/outages.cloudflare-demo.json
```

The checked-in mapping uses the verified Cloudflare Berlin network component, without credentials or router access. It is a fictional dependency demonstration, not Vodafone or an actual apartment broadband connection. Its `allowAutoClose` is **false**: broad network evidence must not close residential cases. A trusted provider feed can enable closure after verifying the exact provider/service-area/component mapping. The JSON config specifies scopes, sources, `pollMs` (default 60 seconds) and `graceMs` (default one hour). Public Statuspage-compatible feeds are supported; other schemas require an adapter. Gemini uses the existing server key/model configuration.

The monitor starts inside the existing long-lived Node process and continues without guest refresh or operator actions. `/operator` shows source health, shared incident state, closure eligibility and AI explanations. Each shared incident visually contains its linked tickets, with a stable incident reference, matching ticket badges, member references and a linked-request count. Unlinked tickets appear under Individual requests; closed/reopened tickets retain their group and individual status. Failed/stale/missing observations cannot establish recovery or close requests. Guest Check update displays the current saved result; it does not trigger automation. Restart after adopting the additive schema changes or changing configuration. Existing history is preserved.

Explicit verification commands (live checks use Gemini quota):

```sh
# Live public feed parsing + real Gemini matching/adversarial cases + accelerated fictional lifecycle:
node --env-file-if-exists=.env.local --import tsx scripts/check-outage-ai.ts

# Build first. Isolated production server on port 3215, real Gemini, fictional outage replay:
node --env-file-if-exists=.env.local --import tsx scripts/demo-outage-automation.ts
```

The scripted acceptance mode (without `--manual`) creates two fictional cases and waits for server-started monitoring to group them, observe replay recovery, and close them after a real one-minute grace period. It performs **zero operator mutations and zero guest closure actions**, then verifies reopening. Temporary storage/server are removed afterward. `--browser` retains the isolated server after verification until Ctrl-C; its disposable operator token is `isolated-m4-automation-demo-token`, used only for this isolated demo. The replay is visibly labelled and is never claimed as a real provider outage. Build before running; allow roughly three minutes and Gemini quota.

The ordinary unit suite remains offline. Evidence is in `docs/verification/m4-automation-live.json` and `m4-automation-http.json`. No real apartment restoration, router telemetry, host messaging, notification delivery, multi-process deployment or M5 offline behavior is claimed.
