"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { replyAudio } from "../lib/voice/playback";
import { VoiceClient, type VoiceState } from "../lib/voice/client";

export type CommunicationMode = "text" | "voice";
export function useVoice({ active, ready, busy, mode, farewellId, draft, setDraft, onFinal }: {
  active: boolean; ready: boolean; busy: boolean; mode: CommunicationMode | null;
  farewellId?: string;
  draft: string; setDraft: (value: string) => void; onFinal: (text: string) => void;
}) {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [resumedId, setResumedId] = useState<string | undefined>();
  const ended = !!farewellId && farewellId !== resumedId;
  const base = useRef("");
  const latest = useRef({ active, mode, onFinal, paused, farewellId, ended });
  useEffect(() => { latest.current = { active, mode, onFinal, paused, farewellId, ended }; }, [active, mode, onFinal, paused, farewellId, ended]);
  const transcript = useCallback((text: string) => setDraft([base.current, text].filter(Boolean).join(" ").slice(0, 1000)), [setDraft]);
  const client = useRef<VoiceClient | null>(null);
  const reset = useCallback(() => { setResumedId(latest.current.farewellId); setPaused(false); setError(null); client.current?.stop(); }, []);
  const resume = useCallback(() => { void replyAudio.unlock(); reset(); }, [reset]);
  const pause = useCallback(() => { setPaused(true); client.current?.stop(); }, []);
  const wait = useCallback(() => { client.current?.stop(); }, []);
  const speak = useCallback((id: string) => {
    if (latest.current.mode === "voice" && latest.current.active && !latest.current.paused && !document.hidden) void client.current?.speak(id);
  }, []);
  useEffect(() => {
    const instance = new VoiceClient({
      state: setState, transcript,
      warning: setError,
      error: (message) => { setPaused(true); setError(message); },
      final: (text) => {
        if (!latest.current.active || latest.current.mode !== "voice" || latest.current.ended || document.hidden) return;
        if (!text.trim()) { setPaused(true); setError("I didn’t catch that. Try talking again."); return; }
        latest.current.onFinal([base.current, text].filter(Boolean).join(" ").slice(0, 1000));
      },
    });
    client.current = instance;
    const hide = () => { if (document.hidden) { setPaused(true); instance.stop(); } };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); instance.stop(); client.current = null; };
  }, [transcript]);
  useEffect(() => {
    if (!active || mode !== "voice") client.current?.stop();
    else if (ready && !busy && state === "idle" && !ended && !paused && !document.hidden) {
      base.current = draft.trim();
      void client.current?.start();
    }
  }, [active, mode, ready, busy, state, paused, ended, draft]);
  return { state, error, ended, paused: paused || (ended && state === "idle"), reset, resume, pause, wait, speak, enableAudio: () => { void replyAudio.unlock().then((ready) => { if (ready) setError(null); }); }, finish: () => client.current?.finish() };
}
