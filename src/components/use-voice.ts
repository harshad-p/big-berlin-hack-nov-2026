"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { replyAudio } from "../lib/voice/playback";
import { VoiceClient, type VoiceState } from "../lib/voice/client";

import type { AssistantId } from "../lib/assistants";

export type CommunicationMode = "text" | "voice";
export function useVoice({ active, ready, busy, mode, assistant = "ramu", farewellId, draft, setDraft, onFinal }: {
  active: boolean; ready: boolean; busy: boolean; mode: CommunicationMode | null;
  assistant?: AssistantId; farewellId?: string;
  draft: string; setDraft: (value: string) => void; onFinal: (text: string) => void;
}) {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [resumedId, setResumedId] = useState<string | undefined>();
  const ended = !!farewellId && farewellId !== resumedId;
  const base = useRef("");
  const replaying = useRef(false);
  const latest = useRef({ active, mode, onFinal, paused, farewellId, ended, assistant });
  useEffect(() => { latest.current = { active, mode, onFinal, paused, farewellId, ended, assistant }; }, [active, mode, onFinal, paused, farewellId, ended, assistant]);
  const transcript = useCallback((text: string) => setDraft([base.current, text].filter(Boolean).join(" ").slice(0, 1000)), [setDraft]);
  const client = useRef<VoiceClient | null>(null);
  const reset = useCallback(() => { replaying.current = false; setResumedId(latest.current.farewellId); setPaused(false); setError(null); client.current?.stop(); }, []);
  const resume = useCallback(() => { void replyAudio.unlock(); reset(); }, [reset]);
  const pause = useCallback(() => { replaying.current = false; setPaused(true); client.current?.stop(); }, []);
  const wait = useCallback(() => { replaying.current = false; client.current?.stop(); }, []);
  const replay = useCallback(async (id: string) => {
    // Replay is an explicit output-only user gesture, in either chat or talk.
    // Keep capture paused until the guest explicitly resumes the conversation.
    setPaused(true); setError(null); client.current?.stop(); replaying.current = true;
    if (!await replyAudio.unlock()) { replaying.current = false; setError("Sound is blocked. Enable audio and try Hear reply again."); return; }
    if (latest.current.active && !document.hidden) await client.current?.speak(id, latest.current.assistant);
  }, []);
  const speak = useCallback((id: string) => {
    if (latest.current.mode === "voice" && latest.current.active && !latest.current.paused && !document.hidden) void client.current?.speak(id, latest.current.assistant);
  }, []);
  useEffect(() => {
    let previous: VoiceState = "idle";
    const instance = new VoiceClient({
      state: (next) => {
        if (next === "idle" && previous === "speaking") replaying.current = false;
        previous = next; setState(next);
      }, transcript,
      warning: (message) => { replaying.current = false; setError(message); },
      error: (message) => { replaying.current = false; setPaused(true); setError(message); },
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
    if (!active || (mode !== "voice" && !replaying.current)) { replaying.current = false; client.current?.stop(); }
    else if (mode === "voice" && !replaying.current && ready && !busy && state === "idle" && !ended && !paused && !document.hidden) {
      base.current = draft.trim();
      void client.current?.start();
    }
  }, [active, mode, ready, busy, state, paused, ended, draft]);
  return { state, error, ended, paused: paused || (ended && state === "idle"), reset, resume, pause, wait, speak, replay, enableAudio: () => { void replyAudio.unlock().then((ready) => { if (ready) setError(null); }); }, finish: () => client.current?.finish() };
}
