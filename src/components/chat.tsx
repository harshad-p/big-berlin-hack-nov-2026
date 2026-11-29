"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apartment, type SourceId } from "../lib/support/apartment";
import type { ChatView, Message } from "../lib/support/types";
import type { SendInput } from "../lib/support/service";
import type { Issue } from "../lib/stay-experience";
import { replyAudio } from "../lib/voice/playback";
import { IssueChoices } from "./issue-choices";
import { useVoice, type CommunicationMode } from "./use-voice";
import { assistants, type AssistantId } from "../lib/assistants";
import { Trinity } from "./trinity";
import { RamuBell } from "./ramu-bell";

async function fetchChat(signal?: AbortSignal): Promise<ChatView> {
  const response = await fetch("/api/chat", { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

function supportStatus(view: ChatView) {
  const ticket = view.ticket!;
  if (ticket.status === "auto_closed") return "Your request was closed automatically after reported service recovery. You can reopen it here if you still need help.";
  if (ticket.autoCloseAt && Number.isFinite(ticket.autoCloseAt)) return `The provider reports recovery. We’ll close your request at ${new Date(ticket.autoCloseAt).toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" })} unless you still need help.`;
  if (ticket.incident && ticket.status !== "resolved" && view.reply.kind !== "urgent") {
    if (ticket.incident.status === "restored" && ticket.status !== "awaiting_guest") {
      return "The shared Wi-Fi service was reported restored. Your request remains open.";
    }
    return ticket.incident.message;
  }
  return {
    open: "Saved in the demo support inbox. No host has been contacted.",
    in_progress: "Demo support is reviewing your request.",
    awaiting_guest: "Demo support reported a fix. Is it working now?",
    resolved: "You confirmed it’s fixed. Your request is resolved.",
  }[ticket.status];
}

function ChatMessage({ message }: { message: Message }) {
  const sources = message.reply?.sourceIds ?? [];
  return <article className={`message ${message.role}`} aria-label={message.role === "guest" ? "You" : "Trinity"}>
    <span className="speaker">{message.role === "guest" ? "You" : "Trinity"}</span>
    <div className="bubble">
      <p>{message.text}</p>
      {sources.length > 0 && <details>
        <summary>More details</summary>
        {sources.map((id) => {
          const source = apartment.sources[id as SourceId];
          return source ? <section key={id}><h3>{source.title}</h3><p>{source.text}</p></section> : null;
        })}
      </details>}
    </div>
  </article>;
}

export function Chat({ assistant: selectedAssistant, onAssistantChange, active = true, startWifi = false, issues = [], selectedIssue, onSelectIssue, onClose, mode: selectedMode, onModeChange }: {
  assistant?: AssistantId; onAssistantChange?: (id: AssistantId) => void;
  mode?: CommunicationMode | null; onModeChange?: (mode: CommunicationMode) => void;
  active?: boolean; startWifi?: boolean; issues?: Issue[];
  selectedIssue?: Issue | null; onSelectIssue?: (issue: Issue) => void; onClose?: () => void;
}) {
  const [localAssistant, setLocalAssistant] = useState<AssistantId>("ramu");
  const assistant = selectedAssistant ?? localAssistant;
  const assistantName = assistants.find((item) => item.id === assistant)!.name;
  const [view, setView] = useState<ChatView | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [safetyReply, setSafetyReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [pending, setPending] = useState<SendInput | null>(null);
  const lock = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const initialWifiRequest = useRef(startWifi);
  const topicPicker = useRef<HTMLDetailsElement>(null);
  const [localMode, setLocalMode] = useState<CommunicationMode | null>(null);
  const mode = selectedMode === undefined ? localMode : selectedMode;
  const finalHandler = useRef<(text: string) => void>(() => {});
  const voice = useVoice({ active, ready: !!view, busy: loading || !!pending || needsRefresh,
    mode, assistant, farewellId: view?.reply.kind === "farewell" ? view.messages.at(-1)?.id : undefined, draft, setDraft, onFinal: (text) => finalHandler.current(text) });
  function chooseAssistant(id: AssistantId) {
    voice.pause();
    if (onAssistantChange) onAssistantChange(id); else setLocalAssistant(id);
  }
  const recording = ["connecting", "listening", "finishing"].includes(voice.state);
  const speak = voice.speak;
  function chooseMode(next: CommunicationMode) {
    if (next === "voice") void replyAudio.unlock();
    voice.reset();
    if (onModeChange) onModeChange(next); else setLocalMode(next);
  }


  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await fetchChat(signal);
      if (signal?.aborted) return;
      setView(next); setPending(null); setNeedsRefresh(false); setError(null);
    } catch {
      if (!signal?.aborted) setError("Chat couldn’t open. Please try again.");
    }
  }, []);

  useEffect(() => {
    if (active) bottom.current?.scrollIntoView?.({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "nearest" });
  }, [view, loading, error, active, selectedIssue, mode, voice.state, voice.error, draft]);

  const send = useCallback(async (payload: SendInput) => {
    if (lock.current) return;
    lock.current = true;
    setLoading(true); setError(null); setPending(payload);
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (typeof failure?.safetyReply === "string") setSafetyReply(failure.safetyReply);
        if (response.status === 409) {
          setNeedsRefresh(true);
          throw new Error("refresh");
        }
        throw new Error("unavailable");
      }
      const next: ChatView = await response.json();
      setView(next); setDraft(""); setPending(null); setSafetyReply(null);
      const latest = next.messages.at(-1);
      if (latest?.role === "assistant") speak(latest.id);
      const shell = input.current?.closest(".chat-shell");
      if (!input.current?.closest("[hidden]") && (shell?.contains(document.activeElement) || document.activeElement === document.body)) input.current?.focus();
    } catch (failure) {
      setError(failure instanceof Error && failure.message === "refresh"
        ? "Your chat changed or expired. Please refresh it to continue."
        : "Your reply wasn’t confirmed. Please retry.");
    } finally { lock.current = false; setLoading(false); }
  }, [speak]);

  useEffect(() => {
    const controller = new AbortController();
    fetchChat(controller.signal).then(async (next) => {
      if (controller.signal.aborted) return;
      setView(next);
      // A suggestion can start only a new conversation. Never replace an
      // existing issue or replay a procedure when returning from My stay.
      const wifi = next.reply.quickReplies.find((reply) => reply.id === "wifi");
      if (initialWifiRequest.current && next.revision === 0 && wifi) {
        initialWifiRequest.current = false;
        await send({ requestId: crypto.randomUUID(), revision: next.revision, message: wifi.label, quickReplyId: "wifi" });
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError("Chat couldn’t open. Please try again.");
    });
    return () => controller.abort();
  }, [send]);

  function submit(message: string, quickReplyId?: SendInput["quickReplyId"]) {
    if (!view || !message.trim() || lock.current || pending || needsRefresh || recording) return;
    voice.wait();
    void send({ requestId: crypto.randomUUID(), revision: view.revision, message: message.trim(), channel: mode === "voice" ? "voice" : "text", ...(quickReplyId ? { quickReplyId } : {}) });
  }

  useEffect(() => {
    finalHandler.current = (text) => {
      if (!active || mode !== "voice" || !view || lock.current || pending || needsRefresh) return;
      void send({ requestId: crypto.randomUUID(), revision: view.revision, message: text.trim(), channel: "voice" });
    };
  }, [active, mode, view, pending, needsRefresh, send]);

  function chooseIssue(issue: Issue) {
    onSelectIssue?.(issue);
    if (topicPicker.current) topicPicker.current.open = false;
    const wifi = view?.reply.quickReplies.find((reply) => reply.id === "wifi");
    // Topic selection must never replace a draft or restart an active issue.
    if (issue.supported && view?.revision === 0 && !draft.trim() && wifi) submit(wifi.label, "wifi");
  }

  async function newDemoConversation() {
    if (lock.current || pending || recording) return;
    lock.current = true;
    voice.pause();
    setLoading(true); setError(null);
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "new_demo_conversation" }), signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error("unavailable");
      const fresh: ChatView = await response.json();
      initialWifiRequest.current = false;
      setView(fresh); setDraft(""); setPending(null); setNeedsRefresh(false); setSafetyReply(null);
      // Leave unsupported-topic guidance before showing the new Wi-Fi entry.
      const wifiIssue = issues.find((issue) => issue.supported);
      if (wifiIssue) onSelectIssue?.(wifiIssue);
    } catch { setError("A new conversation couldn’t open. Please retry."); }
    finally { lock.current = false; setLoading(false); }
  }

  return <section className="chat-shell" aria-label={`${assistantName} chat`}>
      <header className="chat-heading"><span className="support-icon"><RamuBell animate={active && !!view && view.reply.kind !== "urgent"} /></span><div><h2>{assistantName}</h2><p>{apartment.name} · English</p></div>{onClose && <button className="chat-close" onClick={onClose} aria-label="Close chat">×</button>}</header>
      <Trinity compact selected={assistant} onSelect={chooseAssistant} still={view?.reply.kind === "urgent"} disabled={loading || recording} />
      {assistant === "groot" && <p className="voice-hint">Groot speaks in tones. Read the answer below. Safety replies use normal words.</p>}
      {mode && issues.length > 0 && <details className="chat-topics" ref={topicPicker}><summary>Help topics</summary><IssueChoices issues={issues} onSelect={chooseIssue} disabled={!view || loading || !!pending || needsRefresh || recording} /></details>}
      {!!view?.revision && view.reply.kind !== "urgent" && <details className="chat-topics"><summary>Demo controls</summary><p>Earlier cases stay in the support inbox.</p><button type="button" disabled={loading || !!pending || recording} onClick={() => void newDemoConversation()}>New demo conversation</button></details>}
      <section className="conversation" aria-label="Support conversation">
        <div className="messages" role="log" aria-label="Chat messages" aria-live="polite" aria-relevant="additions">
          {view?.messages.map((message) => <ChatMessage key={message.id} message={message} />)}
          {mode === "voice" && draft && !pending && <article className="message guest live-transcript" aria-label="Your transcript">
            <span className="speaker">You · {recording ? "speaking" : "draft"}</span>
            <div className="bubble"><p>{draft}</p></div>
          </article>}
        </div>
        {view?.ticket && <aside className="handover-status" aria-label="Support request">
          <p role="status">{supportStatus(view)}</p>
        </aside>}
        {selectedIssue && !selectedIssue.supported && <div className="issue-guidance" role="status"><h3>{selectedIssue.label}</h3><p>I don’t have approved guidance for this issue. Please use the host contact in your booking confirmation; no request has been sent.</p></div>}
        {!view && !error && <p role="status" className="loading">Opening your chat…</p>}
        {pending && <article className="message guest pending" aria-label="Pending reply"><span className="speaker">You · {loading ? "sending" : "unconfirmed"}</span><div className="bubble"><p>{pending.message}</p></div></article>}
        {loading && <p role="status" className="loading">Finding the next step<span className="loading-dots" aria-hidden="true">…</span></p>}
        {safetyReply && <p role="alert">{safetyReply} Your request wasn’t saved.</p>}
        {error && <div role="alert" className="error"><p>{error}</p>
          <button type="button" disabled={loading} onClick={() => needsRefresh || !view ? void load() : pending ? void send(pending) : void load()}>{needsRefresh ? "Refresh chat" : "Retry"}</button>
        </div>}
        {view && !pending && !needsRefresh && (view.ticket || (mode && (!selectedIssue || selectedIssue.supported))) && <div className="quick-replies" aria-label="Suggested replies">
          {view.ticket && <button type="button" disabled={loading} onClick={() => void load()}>Check update</button>}
          {mode && (!selectedIssue || selectedIssue.supported) && view.reply.quickReplies.map((button) => <button type="button" key={button.id} disabled={loading || recording} className={button.id === "human" ? "help-button" : ""} onClick={() => submit(button.label, button.id as SendInput["quickReplyId"])}>{button.label}</button>)}
        </div>}
        <div ref={bottom} className="chat-end" />
      </section>
      <footer className="composer-area">
        {!mode ? <div className="mode-choice" role="group" aria-label="Choose how to communicate">
          <button type="button" aria-label={`Chat with ${assistantName}`} onClick={() => chooseMode("text")}><strong>Chat with {assistantName}</strong>{" "}<span>Type your messages</span></button>
          <button type="button" aria-label={`Talk to ${assistantName}`} onClick={() => chooseMode("voice")}><strong>Talk to {assistantName}</strong>{" "}<span>Speak and hear replies</span></button>
        </div> : <>
          <div className="communication-bar">
            <span className="mode-label">{mode === "voice" ? "Voice conversation" : "Chat conversation"}</span>
            <div className="mode-switch" role="group" aria-label="Communication mode">
              <button type="button" aria-pressed={mode === "text"} aria-label={mode === "text" ? "Chat mode" : "Switch to chat"} onClick={() => chooseMode("text")}>Chat</button>
              <button type="button" aria-pressed={mode === "voice"} aria-label={mode === "voice" ? "Voice mode" : "Switch to voice"} onClick={() => chooseMode("voice")}>Talk</button>
            </div>
          </div>
          {mode === "voice" && <div className="voice-session">
            <div className="voice-indicator" data-state={voice.paused ? "paused" : voice.state}>
              <span className="voice-dot" aria-hidden="true" />
              <p role="status">{{ idle: voice.paused ? voice.ended ? "Talk finished" : "Paused" : loading ? "Thinking…" : "Getting ready…", connecting: "Connecting microphone…", listening: "Listening", finishing: "Got it…", preparing: "Preparing reply…", speaking: `${assistantName} is speaking` }[voice.state]}</p>
            </div>
            <button type="button" className="voice-pause" onClick={voice.paused ? voice.resume : voice.pause}>{voice.paused ? voice.ended ? "Talk again" : "Resume talking" : ["preparing", "speaking"].includes(voice.state) ? "Stop audio" : "Pause voice"}</button>
          </div>}

        </>}
        {view && mode && <details className="voice-options"><summary>{mode === "voice" ? "Voice controls" : "Audio controls"}</summary><div className="voice-actions">
          {mode === "voice" && voice.state === "listening" && <button type="button" onClick={voice.finish}>Done speaking</button>}
          <button type="button" className="voice-pause" disabled={loading || !!pending || needsRefresh || ["preparing", "speaking"].includes(voice.state)} onClick={() => {
          const latest = view.messages.findLast((message) => message.role === "assistant");
          if (latest) void voice.replay(latest.id);
        }}>Hear reply</button></div></details>}
        {voice.error && <div role="alert" className="voice-notice"><p>{voice.error}</p><button type="button" onClick={voice.enableAudio}>Enable audio</button></div>}
        <form className="composer" hidden={mode !== "text"} onSubmit={(event) => { event.preventDefault(); submit(draft); }}>
          <label className="sr-only" htmlFor="message">Your message</label>
          <input ref={input} id="message" name="message" value={draft} onChange={(event) => { if (!mode) chooseMode("text"); setDraft(event.target.value); }} placeholder="Tell us what’s happening…" maxLength={1000} autoComplete="off" disabled={!view || loading || !!pending || needsRefresh || recording} />
          <button type="submit" disabled={!view || loading || !!pending || needsRefresh || recording || !draft.trim()}>Send</button>
        </form>
        <p className="demo-note">Fictional apartment · Requests are saved to a demo inbox.<br />No host contact or dispatch service is connected.</p>
      </footer>
  </section>;
}
