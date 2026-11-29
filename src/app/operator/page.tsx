"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Ticket } from "../../lib/support/store";
import type { Message } from "../../lib/support/types";
import { canAssociate, type Incident } from "../../lib/support/incidents";
type OperatorTicket = Ticket & { messages: Message[] };
function statusLabel(ticket: Ticket) {
  if (ticket.status === "open") return ticket.events.some((event) => event.status === "resolved") ? "Open again" : "Created";
  return { in_progress: "In progress", awaiting_guest: "Awaiting guest", resolved: "Resolved" }[ticket.status];
}
function eventLabel(event: Ticket["events"][number], index: number) {
  if (index === 0 && event.status === "open") return "Created";
  return { open: "Open again", in_progress: "In progress", awaiting_guest: "Awaiting guest", resolved: "Resolved" }[event.status];
}
export default function OperatorPage() {
  const [token, setToken] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [owner, setOwner] = useState("");
  const [tickets, setTickets] = useState<OperatorTicket[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  const readAbort = useRef<AbortController | null>(null);
  const generation = useRef(0);

  const refresh = useCallback(async (secret: string) => {
    const requestGeneration = ++generation.current;
    readAbort.current?.abort();
    const controller = new AbortController();
    readAbort.current = controller;
    try {
      const response = await fetch("/api/operator?board=1", { cache: "no-store", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) });
      if (!response.ok) throw new Error("Tickets unavailable. Check the local operator token and retry.");
      const next: { tickets: OperatorTicket[]; incidents: Incident[] } = await response.json();
      if (generation.current === requestGeneration && !controller.signal.aborted) {
        setTickets(next.tickets); setIncidents(next.incidents); setError(""); return true;
      }
      return false;
    } catch (failure) {
      if (generation.current !== requestGeneration || controller.signal.aborted) return false;
      throw failure;
    } finally { if (readAbort.current === controller) readAbort.current = null; }
  }, []);

  useEffect(() => () => { generation.current++; readAbort.current?.abort(); }, []);

  useEffect(() => {
    if (!accessToken) return;
    let stopped = false;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || busyRef.current || readAbort.current) return;
      void refresh(accessToken).catch(() => {
        if (!stopped) setError("Live updates unavailable. Showing the last confirmed status; retrying automatically.");
      });
    }, 2000);
    return () => { stopped = true; clearInterval(timer); };
  }, [accessToken, refresh]);

  async function act(ticket?: OperatorTicket, status?: "in_progress" | "awaiting_guest", mutation?: object) {
    if (busyRef.current) return;
    busyRef.current = true;
    generation.current++; readAbort.current?.abort();
    setBusy(true); setError("");
    const secret = accessToken || token;
    try {
      if (ticket || mutation) {
        const response = await fetch("/api/operator", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` }, body: JSON.stringify(mutation ?? { id: ticket!.id, version: ticket!.version, owner, status }), signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error(response.status === 409 ? "This request changed. Refresh before trying again." : "Update wasn’t confirmed. Refresh and retry.");
      }
      if (await refresh(secret)) setAccessToken(secret);
    } catch (failure) { setError((failure as Error).message); }
    finally { busyRef.current = false; setBusy(false); }
  }

  return <main className="operator-page">
    <header className="ticket-board-heading"><div><p className="ticket-eyebrow">SUPPORT VIEW</p><h1>Live tickets</h1><p>Keep guest chat open beside this view.</p></div>
      {accessToken && <div className="ticket-live"><span className={error ? "" : "ticket-live-dot"} aria-hidden="true" />{error ? "Updates interrupted" : "Updates every 2 seconds"}<button disabled={busy} onClick={() => void act()}>Refresh</button></div>}
    </header>
    {!accessToken && <form className="operator-connect" onSubmit={(event) => { event.preventDefault(); void act(); }}>
      <label>Operator token <input type="password" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off" required /></label>
      <button disabled={busy}>Connect support view</button>
    </form>}
    <p className="ticket-demo-note">Fictional demo · No host contact or dispatch is connected.</p>
    {error && <p role="alert" className="ticket-update-error">{error}</p>}
    {accessToken && incidents.map((incident) => <section className="operator-ticket" key={incident.id} aria-label="Shared Wi-Fi incident">
      <h2>Shared Wi-Fi outage</h2><p>Fictional Courtyard apartment · {incident.status === "restored" ? "Restoration reported" : "Investigating"}</p>
      <p>Restoration asks affected guests to check; their requests stay unresolved until they confirm.</p>
      <button disabled={busy} onClick={() => void act(undefined, undefined, { action: "incident", id: incident.id, version: incident.version, eventId: crypto.randomUUID(), status: incident.status === "restored" ? "investigating" : "restored" })}>{incident.status === "restored" ? "Report outage again" : "Report restoration"}</button>
    </section>)}
    {accessToken && tickets.length === 0 && <section className="ticket-empty"><h2>Waiting for a request</h2><p>Choose Get help in guest chat. The new ticket will appear here automatically.</p></section>}
    <section className="ticket-list" aria-label="Support tickets">
      {tickets.map((ticket) => <article key={ticket.id} className="operator-ticket">
        <header className="ticket-card-heading"><div><p className="ticket-reference">{ticket.apartmentId === "demo-apartment-courtyard" ? "Courtyard apartment" : ticket.apartmentId} · {ticket.id.slice(0, 8)}</p><h2>{ticket.guestNeed}</h2></div><span role="status" className="ticket-status" data-status={ticket.status}>{ticket.urgent ? "Urgent · " : ""}{statusLabel(ticket)}</span></header>
        <p className="ticket-owner">Owner: {ticket.owner ?? "Unassigned"}</p>
        {ticket.incidentId && <p>Linked to shared Wi-Fi outage · {incidents.find((incident) => incident.id === ticket.incidentId)?.status === "restored" ? "Restoration reported" : "Investigating"}</p>}
        {incidents.filter((incident) => canAssociate(ticket, incident)).map((incident) => <button key={incident.id} disabled={busy} onClick={() => void act(undefined, undefined, { action: "associate", id: ticket.id, version: ticket.version, incidentId: incident.id })}>Link Wi-Fi outage</button>)}
        <ol className="ticket-timeline" aria-label="Ticket status history">{ticket.events.map((event, index) => <li key={index} data-current={index === ticket.events.length - 1}><span className="ticket-event-dot" aria-hidden="true" /><strong>{eventLabel(event, index)}</strong><time dateTime={new Date(event.at).toISOString()}>{new Date(event.at).toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time><span>{event.actor === "incident" ? event.incidentStatus === "investigating" ? "Shared outage reported again" : "Shared service restoration reported" : event.actor === "guest" ? index === 0 ? "Guest requested help" : event.status === "resolved" ? "Guest confirmed it’s fixed" : "Guest reported a change" : event.owner ?? "Support"}</span></li>)}</ol>
        <details><summary>Conversation and attempted fixes</summary>
          <p>Attempted checks: {ticket.attemptedStepIds.join(", ") || "None"}</p>
          <ul>{ticket.outcomes.map((outcome, index) => <li key={index}>{outcome.stepId}: {outcome.outcome}</li>)}</ul>
          {ticket.messages.map((message) => <p key={message.id}><strong>{message.role === "guest" ? "Guest" : "Ramu Kaaka"}{message.channel ? ` (${message.channel})` : ""}:</strong> {message.text}</p>)}
        </details>
        <details><summary>Operator controls</summary><p>Request: {ticket.id} · Stay: {ticket.stayId}</p>
          {ticket.status !== "resolved" ? <div className="operator-controls"><label>Your name <input value={owner} onChange={(event) => setOwner(event.target.value)} maxLength={60} /></label><div className="operator-actions"><button disabled={busy || !owner.trim()} onClick={() => void act(ticket, "in_progress")}>Take ownership</button><button disabled={busy || !owner.trim() || ticket.status === "open"} onClick={() => void act(ticket, "awaiting_guest")}>Ask for confirmation</button></div></div> : <p>The guest confirmed resolution.</p>}
        </details>
      </article>)}
    </section>
  </main>;
}
