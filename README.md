# Guest support copilot

A mobile-first Arbio-inspired guest portal for the Arbio challenge, with My stay, an apartment guide, and **Ramu Kaaka**, the reception-bell stay assistant, in a floating chat. Independent prototype with fictional stay data; no integration into Arbio's actual app. M2 adds online Gradium voice to the same chat; tickets, offline support and SMS arrive later.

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

Open [the local app](http://127.0.0.1:3000). Start on **My stay**, open **Apartment guide** for approved instructions, or select **Get help** to chat. Type “The apartment Wi-Fi won’t connect” to exercise Gemini, or use quick replies for approved steps without provider calls. With missing credentials, free text returns a safe fallback; urgent and human-help requests still work.

Get help and the bottom-right launcher open a floating chat over the current portal page. Close it with the close button or Escape; reopening preserves your draft, topic and conversation. You can keep using the portal behind it. On mobile the panel nearly fills the screen. Restart an already-running development server after procedure/server changes: its in-memory service can retain older code across hot reloads. Restarting clears temporary chats. Do not overwrite an existing `.env.local` when setting up again.

The assistant is **Ramu Kaaka**. Tap **Ask Ramu Kaaka** on the reception-bell launcher to open it. The same small bell with subtle eyes appears in the header and gives one brief press/wobble greeting. There is no sound or repeated bouncing; reduced-motion preferences disable motion and urgent sessions stay still. The portal retains its Arbio-inspired identity.

My stay now opens with an automatic welcome and a clearly simulated key-collection acknowledgement, without asking you to confirm arrival. Suggested topics change with the Berlin stay date: arrival-day help, issues during the stay, departure questions, and after-stay help. Only Wi-Fi offers troubleshooting; other topics show honest contact guidance and send no requests. Damage remains available in every phase. Opening/reloading the page refreshes the date context; there is no location tracking, phone notification or real key-collection integration.

Issue shortcuts stay on My stay and open the agent under **Get help**. Inside the agent, expand **Help topics** for all issues, including topics outside the current stay phase. Unsupported-topic guidance appears there; it sends no message to Gemini or the host. Selecting a topic preserves an existing chat and draft.

Click **Wi-Fi won’t connect** to start the approved flow in one click when first opening a new chat. Existing conversations resume rather than restart. To demo other phases, adjust `arrivalDate`, `departureDate` and the fictional `keyCollection.collectedAt` in `src/lib/support/apartment.ts`, keep the display dates consistent, and restart the server. The unit tests cover every phase without changing your system clock.

## M2 voice

Set `GRADIUM_API_KEY` in `.env.local`; optionally set `GRADIUM_VOICE_ID` to a voice available in your Gradium account. The default is the English voice `Bla6SbVMczYnOhfK` from the official REST example, not a custom Ramu Kaaka voice. Restart the server. Keys stay on the server; the browser receives a fresh single-use token per transcription connection.

Open Get help → **Use microphone**, allow microphone access, speak a short fictional Wi-Fi problem, then select **Done speaking**. The live transcript appears in the message field. Check it, then **Send**; the validated reply appears in chat and plays aloud. Each recording is limited to 60 seconds and the message limit remains 1,000 characters. Select **Use microphone** again for the next turn; there is no always-on listening or automatic transcript submission.

**Stop audio** interrupts speech preparation/playback. **Use text** stops capture/playback and preserves the transcript as a draft. Typing also switches to text. Closing the panel, hiding the browser tab or leaving the page releases the microphone and cancels playback. Conversation history, attempted checks and retry IDs remain in the same support session. A failed voice request leaves text available; unconfirmed chat sends use the existing Retry action.

Voice requires connectivity, browser microphone permission and AudioWorklet support. Microphone access works on localhost or HTTPS. This unauthenticated prototype restricts `/api/voice` to same-origin localhost requests, with a valid existing chat cookie and 12 provider requests per session per minute. A session cookie is not stay authentication: add real authorization before enabling hosted voice. No raw audio is saved by this app; audio goes to Gradium for processing. Only assistant messages from the server-owned conversation can be synthesized.

Run `npm run check:voice` separately to use live provider quota. It generates fictional Wi-Fi speech with Gradium, transcribes two turns, sends each through the real Gemini support service, synthesizes both validated replies and continues by text. The safe report is `docs/verification/m2-voice.json`; no raw audio is saved. This checks provider integration, not physical microphone capture, audible playback or browser interruption.

Manual acceptance (not part of `npm test`):

1. Speak a fictional Wi-Fi issue → review/send → hear the grounded reply. Continue at least one troubleshooting step by voice, then **Use text** and finish using the same chat. Verify steps do not repeat.
2. During speech preparation and playback, select **Stop audio**; confirm silence and retained reply. Start another recording to interrupt playback, then cancel with **Use text**.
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
- Gemini interprets free text in conversation context and selects a structured decision. Server code accepts only exact approved replies, sources, buttons, and eligible steps. Unapproved output uses a safe fallback without truncating instructions.
- Explicit application state tracks attempted steps, outcomes, stopping conditions, guest confirmation, and human-help requests. Quick replies execute validated transitions locally. Exhausted checks stop; a returning problem offers human contact without restarting attempted steps.
- Provider calls time out after 12 seconds, with no automatic retries. Gemini 3/4 models use low thinking for this constrained procedure-selection task. “Try again” retries interpretation without discarding the active procedure. Unconfirmed HTTP sends reuse the same request ID to avoid duplicate turns.

## Current limits

M2 implementation is ready for review with automated checks. Live Gradium two-turn verification passed with generated fictional speech; physical microphone/playback verification remains pending; see PROGRESS.md. M3 has not started.

Sessions live in one server process, expire after an hour of inactivity, and disappear on server restart. The cookie also expires an hour after opening the chat. Reloading within that window preserves the conversation while the process survives. Limits: 500 active sessions, 100 turns per session, 1,000 characters per guest message. This is a local demo, not an authenticated stay portal or a deployment-ready multi-instance service.

Requests are **not sent to support**. There are no persistent tickets, outage tracking, offline support, or SMS yet. The fictional apartment has no working host contact; the demo directs guests to the host contact in their booking confirmation. Urgent guidance is a conservative keyword/model route, not a comprehensive emergency detection system.

## Gemini API reference

The server adapter uses Google’s [generateContent REST endpoint](https://ai.google.dev/api/generate-content) with [structured JSON output](https://ai.google.dev/gemini-api/docs/structured-output). The key is sent in a server request header and is never returned to the browser or logged.
