"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apartment } from "../lib/support/apartment";
import type { CommunicationMode } from "./use-voice";
import { replyAudio } from "../lib/voice/playback";
import { Chat } from "./chat";
import { allIssues, getStayExperience, type Issue } from "../lib/stay-experience";
import { IssueChoices } from "./issue-choices";
import { Trinity } from "./trinity";
import { assistants, type AssistantId } from "../lib/assistants";
import { RamuBell } from "./ramu-bell";

type Page = "stay" | "guide";

function ApartmentIllustration() {
  return <svg viewBox="0 0 540 390" role="img" aria-label="Illustration of the fictional courtyard apartment" className="apartment-illustration">
    <rect width="540" height="390" fill="#e4e6dc" />
    <circle cx="455" cy="75" r="39" fill="#dceb85" />
    <path d="M0 300H540V390H0Z" fill="#d0d4c8" />
    <path d="M72 330V88L318 48V330Z" fill="#f7f7f3" />
    <path d="M318 48L449 100V330H318Z" fill="#c4c8bd" />
    <path d="M62 90L318 42L460 99" fill="none" stroke="#121212" strokeWidth="5" />
    {[112, 188, 264].map((x) => [119, 196].map((y) => <g key={`${x}-${y}`}><rect x={x} y={y} width="36" height="49" rx="1" fill="#23302e" /><path d={`M${x + 18} ${y}v49M${x} ${y + 25}h36`} stroke="#e8eade" strokeWidth="2" /><rect x={x - 4} y={y + 49} width="44" height="5" fill="#b9bdb2" /></g>))}
    {[343, 398].map((x) => [129, 207].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="27" height="43" fill="#54615b" />))}
    <path d="M182 330V270H228V330" fill="#b0b79d" stroke="#121212" strokeWidth="2" />
    <circle cx="217" cy="302" r="2" fill="#121212" />
    <path d="M0 348H540M45 375L160 330M440 375L362 330" stroke="#b7bfb0" strokeWidth="2" />
    <path d="M471 329V250" stroke="#344238" strokeWidth="6" /><ellipse cx="464" cy="241" rx="32" ry="55" fill="#8c9b6b" /><ellipse cx="487" cy="267" rx="23" ry="36" fill="#a9b883" />
    <path d="M42 329V280" stroke="#344238" strokeWidth="4" /><ellipse cx="42" cy="271" rx="24" ry="36" fill="#a9b883" />
  </svg>;
}

export function GuestPortal({ now, initialChatOpen = false, initialMode = null }: { now: string; initialChatOpen?: boolean; initialMode?: CommunicationMode | null }) {
  const [assistant, setAssistant] = useState<AssistantId>("ramu");
  const assistantName = assistants.find((item) => item.id === assistant)!.name;
  const [mode, setMode] = useState<CommunicationMode | null>(initialMode);
  const [page, setPage] = useState<Page>("stay");
  const [openedHelp, setOpenedHelp] = useState(initialChatOpen);
  const [chatOpen, setChatOpen] = useState(initialChatOpen);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [startWifi, setStartWifi] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const experience = getStayExperience(apartment.stay, new Date(now));
  const closeHelp = useCallback(() => {
    setChatOpen(false);
  }, []);
  useEffect(() => {
    if (!chatOpen) {
      if (openedHelp) {
        if (opener.current?.isConnected) opener.current.focus();
        else launcher.current?.focus();
      }
      return;
    }
    panel.current?.focus();
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); closeHelp(); }
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [chatOpen, openedHelp, closeHelp]);
  function selectIssue(issue: Issue) {
    setSelectedIssue(issue);
    if (!mode) setMode("text");
    if (issue.supported && !openedHelp) setStartWifi(true);
    navigate("help");
  }
  function navigate(next: Page | "help") {
    if (next === "help") {
      if (!chatOpen && document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
      setOpenedHelp(true);
      setChatOpen(true);
    } else setPage(next);
  }
  return <div className="portal">
    {/* Native GET submission also works before React has hydrated the buttons. */}
    <form id="open-help" action="/" method="get" onSubmit={(event) => {
      event.preventDefault();
      const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
      if (submitter?.value === "chat") setMode("text");
      if (submitter?.value === "talk") { void replyAudio.unlock(); setMode("voice"); }
      navigate("help");
    }} />
    <a className="skip-link" href="#portal-content">Skip to content</a>
    <header className="portal-header">
      <div className="portal-header-inner">
        <button className="wordmark" onClick={() => navigate("stay")} aria-label="Arbio-inspired portal home">Arbio<span>guest portal</span></button>
        <nav aria-label="Guest portal">
          {([ ["stay", "My stay"], ["guide", "Apartment guide"] ] as const).map(([id, label]) => <button key={id} aria-current={page === id ? "page" : undefined} onClick={() => navigate(id)}>{label}</button>)}
          <button type="submit" form="open-help" name="help" value="open" aria-expanded={chatOpen} aria-controls="floating-support">Get help</button>
        </nav>
        <span className="demo-tag">Demo stay</span>
      </div>
    </header>
    <main id="portal-content" className="portal-content">
      {page === "stay" && <>
        <div className="page-heading"><span className="eyebrow">YOUR HOME IN BERLIN</span><h1>{experience.title}</h1><p>{experience.message}</p><span className="welcome-note">Fictional demo stay{experience.keysCollected ? " · Key collection is simulated" : ""}</span></div>
        <section className="stay-suggestions" aria-label="Suggested help for your stay">
          <h2>{experience.phase === "arrival" ? "Help as you settle in" : experience.phase === "departure" ? "Before you leave" : experience.phase === "after" ? "After your stay" : "Help for your stay"}</h2>
          <IssueChoices issues={experience.suggestions} onSelect={selectIssue} />
        </section>
        <section className="stay-card" aria-label="Your stay">
          <div className="stay-art"><ApartmentIllustration /><span className="art-caption">Fictional apartment illustration</span></div>
          <div className="stay-card-body"><span className="pill">Your demo reservation</span><h2>{apartment.name}</h2><p className="location">{apartment.location}</p>
            <dl className="stay-facts"><div><dt>Arrival</dt><dd>{apartment.stay.arrival}</dd></div><div><dt>Departure</dt><dd>{apartment.stay.departure}</dd></div><div><dt>Guests</dt><dd>{apartment.stay.guests} guests</dd></div><div><dt>Reference</dt><dd>{apartment.stay.reference}</dd></div></dl>
            <button className="button-dark" onClick={() => navigate("guide")}>Open apartment guide</button>
          </div>
        </section>
        <div className="stay-grid">
          <section className="portal-card wifi-card"><span className="card-symbol" aria-hidden="true">⌁</span><h2>Settle in. Get connected.</h2><dl><div><dt>Wi-Fi network</dt><dd>{apartment.wifi.network}</dd></div><div><dt>Password</dt><dd>{showPassword ? apartment.wifi.password : "••••••••••••"}</dd></div></dl><button className="text-button" aria-expanded={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide password" : "Show password"}</button></section>
          <section className="portal-card help-card"><span className="card-symbol"><RamuBell /></span><h2>A little help goes a long way.</h2><p>Meet Trinity: Ramu Kaaka, Stayce and Groot. Get step-by-step help for your apartment’s Wi-Fi.</p><div className="support-entry-actions"><button type="submit" form="open-help" name="help" value="chat" className="button-dark">Chat with {assistantName}</button><button type="submit" form="open-help" name="help" value="talk" className="talk-entry">Talk to {assistantName}</button></div></section>
        </div>
        <p className="booking-note">For arrival instructions and checkout times, use your booking confirmation.</p>
      </>}
      {page === "guide" && <>
        <div className="page-heading"><span className="eyebrow">GOOD TO KNOW</span><h1>Your apartment guide.</h1><p>Guidance for {apartment.name}.</p></div>
        <div className="guide-layout"><section className="guide-topics" aria-label="Apartment instructions">
          {Object.entries(apartment.sources).map(([id, source]) => <details key={id} className="guide-topic"><summary>{source.title}</summary><p>{source.text}</p></details>)}
        </section><aside className="guide-aside"><span className="card-symbol"><RamuBell /></span><h2>Need a hand?</h2><p>Get one clear step at a time, with your apartment details already in the chat.</p><div className="support-entry-actions"><button type="submit" form="open-help" name="help" value="chat" className="button-dark">Chat with {assistantName}</button><button type="submit" form="open-help" name="help" value="talk" className="talk-entry">Talk to {assistantName}</button></div><p className="small-note">For details not listed here, check your booking confirmation.</p></aside></div>
      </>}
    </main>
    <section id="floating-support" className="floating-support" role="dialog" aria-label={assistantName} aria-modal="false" tabIndex={-1} ref={panel} hidden={!chatOpen}>
          {openedHelp && <Chat assistant={assistant} onAssistantChange={setAssistant} mode={mode} onModeChange={setMode} active={chatOpen} startWifi={startWifi} onClose={closeHelp}
            issues={[...experience.suggestions, ...allIssues.filter((issue) => !experience.suggestions.some((suggestion) => suggestion.id === issue.id))]}
            selectedIssue={selectedIssue} onSelectIssue={selectIssue} />}
    </section>
    <div className="trinity-launcher" hidden={chatOpen}><span className="trinity-caption">TRINITY · HERE FOR YOUR STAY</span><Trinity selected={assistant} onSelect={setAssistant}>
    <button type="submit" form="open-help" name="help" value="open" ref={launcher} className="chat-launcher" hidden={chatOpen} aria-label={`Ask ${assistantName}`} aria-controls="floating-support" aria-expanded={chatOpen}><RamuBell /><span className="sr-only">Ask {assistantName}</span></button>
    </Trinity><span className="trinity-hint">Choose a voice. Ring for help.</span></div>
    <footer className="portal-footer"><span>Arbio-inspired independent prototype</span><span>Fictional stay · No connection to Arbio’s booking system</span></footer>
  </div>;
}
