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

The guest sees the welcome and suggested help immediately on My stay. Every portal issue shortcut opens the agent under `Get help` with that issue selected. The agent also has a collapsible `Help topics` picker containing all issues, with stay-relevant topics first. Selecting Wi-Fi can start a new approved conversation; an existing chat or draft is preserved. Unsupported topics show honest contact guidance inside the agent. Guests can also type a problem. Gemini selects a relevant next step using fictional apartment instructions. M2 adds opt-in online voice to the same support session: review the transcript before sending, hear the reply, interrupt audio, or switch to text.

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
- Two-way SMS through Vonage, using the same support logic and tickets, for basic phones or guests without mobile data. Requires cellular SMS service.
- Optional Vonage 2FA, Tavily research, and Aikido submission preparation.

An external outage does not resolve an affected guest’s ticket. Restoration is a reason to check in; guest confirmation can close their issue. A guest reporting “fixed” updates their own case, not every case linked to the outage.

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
