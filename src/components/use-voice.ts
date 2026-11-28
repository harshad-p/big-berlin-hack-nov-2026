"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { VoiceClient, type VoiceState } from "../lib/voice/client";

export function useVoice(active: boolean, setDraft: (value: string) => void) {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);
  const base = useRef("");
  const transcript = useCallback((text: string) => setDraft([base.current, text].filter(Boolean).join(" ").slice(0, 1000)), [setDraft]);
  const client = useRef<VoiceClient | null>(null);
  const text = useCallback(() => { enabledRef.current = false; setEnabled(false); client.current?.stop(); }, []);
  const speak = useCallback((id: string) => { if (enabledRef.current) void client.current?.speak(id); }, []);
  useEffect(() => {
    const instance = new VoiceClient({ state: setState, transcript, error: setError });
    client.current = instance;
    const hide = () => { if (document.hidden) instance.stop(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); instance.stop(); client.current = null; };
  }, [transcript]);
  useEffect(() => {
    if (!active) client.current?.stop();
  }, [active]);
  return { state, error, enabled, text, speak, stop: () => client.current?.stop(), finish: () => client.current?.finish(),
    start: (draft: string) => {
      base.current = draft.trim(); setError(null); enabledRef.current = true; setEnabled(true); void client.current?.start();
    },
  };
}
