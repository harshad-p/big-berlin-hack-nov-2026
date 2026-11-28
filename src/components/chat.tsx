"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apartment, type SourceId } from "../lib/support/apartment";
import type { ChatView, Message } from "../lib/support/types";
import type { SendInput } from "../lib/support/service";

async function fetchChat(signal?: AbortSignal): Promise<ChatView> {
  const response = await fetch("/api/chat", { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

function ChatMessage({ message }: { message: Message }) {
  const sources = message.reply?.sourceIds ?? [];
  return <article className={`message ${message.role}`} aria-label={message.role === "guest" ? "You" : "Stay support"}>
    <span className="speaker">{message.role === "guest" ? "You" : "Stay support"}</span>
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

export function Chat() {
  const [view, setView] = useState<ChatView | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [pending, setPending] = useState<SendInput | null>(null);
  const lock = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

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
    const controller = new AbortController();
    fetchChat(controller.signal).then((next) => {
      if (!controller.signal.aborted) setView(next);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Chat couldn’t open. Please try again.");
    });
    return () => controller.abort();
  }, []);
  useEffect(() => { bottom.current?.scrollIntoView?.({ behavior: "smooth", block: "end" }); }, [view, loading, error]);

  async function send(payload: SendInput) {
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
      setView(await response.json()); setDraft(""); setPending(null);
      input.current?.focus();
    } catch (failure) {
      setError(failure instanceof Error && failure.message === "refresh"
        ? "Your chat changed or expired. Please refresh it to continue."
        : "Your reply wasn’t confirmed. Please retry.");
    } finally { lock.current = false; setLoading(false); }
  }

  function submit(message: string, quickReplyId?: SendInput["quickReplyId"]) {
    if (!view || !message.trim() || lock.current || pending || needsRefresh) return;
    void send({ requestId: crypto.randomUUID(), revision: view.revision, message: message.trim(), ...(quickReplyId ? { quickReplyId } : {}) });
  }

  return <main className="app">
    <header className="stay-header">
      <div className="brand"><span className="brand-mark" aria-hidden="true">⌂</span><span>stay support</span></div>
      <span className="demo-tag">Demo stay</span>
    </header>
    <div className="chat-shell">
      <section className="apartment-header" aria-label="Your apartment">
        <span className="eyebrow">HERE FOR YOUR STAY</span>
        <h1>{apartment.name}</h1>
        <p>{apartment.location}</p>
      </section>
      <section className="conversation" aria-label="Support conversation">
        <div className="conversation-heading"><span className="support-icon" aria-hidden="true">✳</span><div><h2>A little help, one step at a time.</h2><p>Let’s get your stay back on track.</p></div></div>
        <div className="messages" role="log" aria-label="Chat messages" aria-live="polite" aria-relevant="additions">
          {view?.messages.map((message) => <ChatMessage key={message.id} message={message} />)}
        </div>
        {!view && !error && <p role="status" className="loading">Opening your chat…</p>}
        {pending && <article className="message guest pending" aria-label="Pending reply"><span className="speaker">You · {loading ? "sending" : "unconfirmed"}</span><div className="bubble"><p>{pending.message}</p></div></article>}
        {loading && <p role="status" className="loading">Finding the next step<span className="loading-dots" aria-hidden="true">…</span></p>}
        {error && <div role="alert" className="error"><p>{error}</p>
          <button type="button" disabled={loading} onClick={() => needsRefresh || !view ? void load() : pending ? void send(pending) : void load()}>{needsRefresh ? "Refresh chat" : "Retry"}</button>
        </div>}
        {view && !pending && !needsRefresh && <div className="quick-replies" aria-label="Suggested replies">
          {view.reply.quickReplies.map((button) => <button type="button" key={button.id} disabled={loading} className={button.id === "human" ? "help-button" : ""} onClick={() => submit(button.label, button.id as SendInput["quickReplyId"])}>{button.label}</button>)}
        </div>}
        <div ref={bottom} className="chat-end" />
      </section>
      <footer className="composer-area">
        <form className="composer" onSubmit={(event) => { event.preventDefault(); submit(draft); }}>
          <label className="sr-only" htmlFor="message">Your message</label>
          <input ref={input} id="message" name="message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Tell us what’s happening…" maxLength={1000} autoComplete="off" disabled={!view || loading || !!pending || needsRefresh} />
          <button type="submit" disabled={!view || loading || !!pending || needsRefresh || !draft.trim()}>Send</button>
        </form>
        <p className="demo-note">Fictional apartment · Requests aren’t sent to support.<br />Chat is temporary and resets when the server restarts.</p>
      </footer>
    </div>
  </main>;
}
