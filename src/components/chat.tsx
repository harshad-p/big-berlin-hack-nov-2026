"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apartment, type SourceId } from "../lib/support/apartment";
import type { ChatView, Message } from "../lib/support/types";
import type { SendInput } from "../lib/support/service";
import type { Issue } from "../lib/stay-experience";
import { IssueChoices } from "./issue-choices";
import { useVoice } from "./use-voice";
import { RamuBell } from "./ramu-bell";

async function fetchChat(signal?: AbortSignal): Promise<ChatView> {
  const response = await fetch("/api/chat", { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

function ChatMessage({ message }: { message: Message }) {
  const sources = message.reply?.sourceIds ?? [];
  return <article className={`message ${message.role}`} aria-label={message.role === "guest" ? "You" : "Ramu Kaaka"}>
    <span className="speaker">{message.role === "guest" ? "You" : "Ramu Kaaka"}</span>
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

export function Chat({ active = true, startWifi = false, issues = [], selectedIssue, onSelectIssue, onClose }: {
  active?: boolean; startWifi?: boolean; issues?: Issue[];
  selectedIssue?: Issue | null; onSelectIssue?: (issue: Issue) => void; onClose?: () => void;
}) {
  const [view, setView] = useState<ChatView | null>(null);
  const [draft, setDraft] = useState("");
  const voice = useVoice(active, setDraft);
  const recording = ["connecting", "listening", "finishing"].includes(voice.state);
  const speak = voice.speak;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [pending, setPending] = useState<SendInput | null>(null);
  const lock = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const initialWifiRequest = useRef(startWifi);
  const topicPicker = useRef<HTMLDetailsElement>(null);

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
  }, [view, loading, error, active, selectedIssue]);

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
        if (response.status === 409) {
          setNeedsRefresh(true);
          throw new Error("refresh");
        }
        throw new Error("unavailable");
      }
      const next: ChatView = await response.json();
      setView(next); setDraft(""); setPending(null);
      const latest = next.messages.at(-1);
      if (latest?.role === "assistant" && !input.current?.closest("[hidden]")) speak(latest.id);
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
    voice.stop();
    void send({ requestId: crypto.randomUUID(), revision: view.revision, message: message.trim(), channel: voice.enabled ? "voice" : "text", ...(quickReplyId ? { quickReplyId } : {}) });
  }

  function chooseIssue(issue: Issue) {
    onSelectIssue?.(issue);
    if (topicPicker.current) topicPicker.current.open = false;
    const wifi = view?.reply.quickReplies.find((reply) => reply.id === "wifi");
    // Topic selection must never replace a draft or restart an active issue.
    if (issue.supported && view?.revision === 0 && !draft.trim() && wifi) submit(wifi.label, "wifi");
  }

  return <section className="chat-shell" aria-label="Ramu Kaaka chat">
      <header className="chat-heading"><span className="support-icon"><RamuBell animate={active && !!view && view.reply.kind !== "urgent"} /></span><div><h2>Ramu Kaaka</h2><p>{apartment.name} · English</p></div>{onClose && <button className="chat-close" onClick={onClose} aria-label="Close chat">×</button>}</header>
      {issues.length > 0 && <details className="chat-topics" ref={topicPicker}><summary>Help topics</summary><IssueChoices issues={issues} onSelect={chooseIssue} disabled={!view || loading || !!pending || needsRefresh || recording} /></details>}
      <section className="conversation" aria-label="Support conversation">
        <div className="messages" role="log" aria-label="Chat messages" aria-live="polite" aria-relevant="additions">
          {view?.messages.map((message) => <ChatMessage key={message.id} message={message} />)}
        </div>
        {selectedIssue && !selectedIssue.supported && <div className="issue-guidance" role="status"><h3>{selectedIssue.label}</h3><p>I don’t have approved guidance for this issue. Please use the host contact in your booking confirmation; no request has been sent.</p></div>}
        {!view && !error && <p role="status" className="loading">Opening your chat…</p>}
        {pending && <article className="message guest pending" aria-label="Pending reply"><span className="speaker">You · {loading ? "sending" : "unconfirmed"}</span><div className="bubble"><p>{pending.message}</p></div></article>}
        {loading && <p role="status" className="loading">Finding the next step<span className="loading-dots" aria-hidden="true">…</span></p>}
        {error && <div role="alert" className="error"><p>{error}</p>
          <button type="button" disabled={loading} onClick={() => needsRefresh || !view ? void load() : pending ? void send(pending) : void load()}>{needsRefresh ? "Refresh chat" : "Retry"}</button>
        </div>}
        {view && !pending && !needsRefresh && (!selectedIssue || selectedIssue.supported) && <div className="quick-replies" aria-label="Suggested replies">
          {view.reply.quickReplies.map((button) => <button type="button" key={button.id} disabled={loading || recording} className={button.id === "human" ? "help-button" : ""} onClick={() => submit(button.label, button.id as SendInput["quickReplyId"])}>{button.label}</button>)}
        </div>}
        <div ref={bottom} className="chat-end" />
      </section>
      <footer className="composer-area">
        <div className="voice-controls" aria-label="Voice controls">
          <button type="button" disabled={!view || loading || !!pending || needsRefresh || recording || draft.length >= 1000} onClick={() => voice.start(draft)}>Use microphone</button>
          {voice.state === "listening" && <button type="button" onClick={voice.finish}>Done speaking</button>}
          {["preparing", "speaking"].includes(voice.state) && <button type="button" onClick={voice.stop}>Stop audio</button>}
          {(voice.enabled || voice.state !== "idle") && <button type="button" onClick={voice.text}>Use text</button>}
        </div>
        {voice.state !== "idle" && <p role="status" className="voice-status">{{ connecting: "Opening microphone…", listening: "Listening… Your transcript appears below.", finishing: "Finishing transcript…", preparing: "Preparing audio…", speaking: "Ramu Kaaka is speaking." }[voice.state]}</p>}
        {voice.enabled && voice.state === "idle" && <p className="voice-status">Check your transcript, then send. Replies will play aloud.</p>}
        {voice.error && <p role="alert" className="voice-status">{voice.error}</p>}
        <form className="composer" onSubmit={(event) => { event.preventDefault(); submit(draft); }}>
          <label className="sr-only" htmlFor="message">Your message</label>
          <input ref={input} id="message" name="message" value={draft} onChange={(event) => { voice.text(); setDraft(event.target.value); }} placeholder="Tell us what’s happening…" maxLength={1000} autoComplete="off" disabled={!view || loading || !!pending || needsRefresh || recording} />
          <button type="submit" disabled={!view || loading || !!pending || needsRefresh || recording || !draft.trim()}>Send</button>
        </form>
        <p className="demo-note">Fictional apartment · Requests aren’t sent to support.<br />Chat is temporary and resets when the server restarts.</p>
      </footer>
  </section>;
}
