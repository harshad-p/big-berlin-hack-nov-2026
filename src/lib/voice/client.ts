export type VoiceState = "idle" | "connecting" | "listening" | "finishing" | "preparing" | "speaking";
type Events = { state: (state: VoiceState) => void; transcript: (text: string) => void; error: (text: string) => void };

export class Transcript {
  private segments = new Map<number, string>();
  private ended = false;
  text(message: { text?: string; start_s?: number }) {
    if (this.ended || typeof message.text !== "string" || typeof message.start_s !== "number") return;
    this.segments.set(message.start_s, message.text);
    return this.value();
  }
  value() { return [...this.segments].sort(([a], [b]) => a - b).map(([, text]) => text.trim()).join(" ").trim(); }
  finish() { if (this.ended) return; this.ended = true; return this.value(); }
}

export class VoiceClient {
  private generation = 0;
  private controller?: AbortController;
  private socket?: WebSocket;
  private stream?: MediaStream;
  private context?: AudioContext;
  private source?: MediaStreamAudioSourceNode;
  private capture?: AudioWorkletNode;
  private audio?: HTMLAudioElement;
  private objectUrl?: string;
  private timer?: ReturnType<typeof setTimeout>;
  private finishing = false;
  constructor(private events: Events) {}

  stop = () => {
    this.generation++;
    this.controller?.abort();
    this.socket?.close(); this.socket = undefined;
    this.releaseMic();
    this.audio?.pause(); this.audio = undefined;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = undefined;
    clearTimeout(this.timer);
    this.events.state("idle");
  };
  private releaseMic() {
    this.capture?.disconnect(); this.capture = undefined;
    this.source?.disconnect(); this.source = undefined;
    this.stream?.getTracks().forEach((track) => track.stop()); this.stream = undefined;
    void this.context?.close(); this.context = undefined;
  }
  private fail(generation: number, message = "Voice isn’t available. You can keep typing.") {
    if (generation !== this.generation) return;
    this.stop(); this.events.error(message);
  }
  private async request(body: object, signal: AbortSignal) {
    const response = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
    if (!response.ok) throw new Error("unavailable");
    return response;
  }
  start = async () => {
    this.stop();
    const generation = this.generation;
    this.finishing = false;
    this.controller = new AbortController();
    const signal = this.controller.signal;
    this.events.state("connecting");
    this.timer = setTimeout(() => this.fail(generation), 20_000);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      if (generation !== this.generation) { stream.getTracks().forEach((track) => track.stop()); return; }
      this.stream = stream;
      const context = new AudioContext({ sampleRate: 24000 }); this.context = context;
      await context.resume();
      await context.audioWorklet.addModule("/voice-capture.js");
      const { token } = await (await this.request({ action: "token" }, signal)).json();
      if (generation !== this.generation) return;
      const socket = new WebSocket(`wss://api.gradium.ai/api/speech/asr?token=${encodeURIComponent(token)}`);
      this.socket = socket;
      const transcript = new Transcript();
      socket.onopen = () => {
        if (generation !== this.generation) return;
        socket.send(JSON.stringify({ type: "setup", model_name: "default", input_format: `pcm_${context.sampleRate}`, json_config: { language: "en", delay_in_frames: 16 } }));
      };
      socket.onmessage = (event) => {
        if (generation !== this.generation) return;
        try {
          const message = JSON.parse(event.data);
          if (message.type === "ready" && !this.capture) {
            clearTimeout(this.timer);
            this.source = context.createMediaStreamSource(stream);
            this.capture = new AudioWorkletNode(context, "voice-capture");
            this.capture.port.onmessage = (event: MessageEvent<ArrayBuffer | string>) => {
              if (generation !== this.generation || socket.readyState !== WebSocket.OPEN) return;
              if (event.data === "flushed") {
                socket.send(JSON.stringify({ type: "end_of_stream" })); this.releaseMic(); return;
              }
              if (typeof event.data === "string") return;
              const bytes = new Uint8Array(event.data);
              let binary = "";
              for (const byte of bytes) binary += String.fromCharCode(byte);
              if (socket.bufferedAmount > 256_000) { this.fail(generation); return; }
              socket.send(JSON.stringify({ type: "audio", audio: btoa(binary) }));
            };
            this.source.connect(this.capture); this.capture.connect(context.destination);
            this.events.state("listening");
            this.timer = setTimeout(this.finish, 60_000);
          } else if (message.type === "text") {
            const value = transcript.text(message);
            if (value !== undefined) {
              this.events.transcript(value.slice(0, 1000));
              if (value.length >= 1000) this.finish();
            }
          } else if (message.type === "end_of_stream") {
            const value = transcript.finish();
            if (value !== undefined) this.events.transcript(value.slice(0, 1000));
            this.stop();
          } else if (message.type === "error") this.fail(generation);
        } catch { this.fail(generation); }
      };
      socket.onerror = () => this.fail(generation);
      socket.onclose = () => this.fail(generation, "Voice stopped. Check your transcript or keep typing.");
    } catch (error) {
      this.fail(generation, error instanceof DOMException && error.name === "NotAllowedError" ? "Microphone access is off. You can keep typing." : undefined);
    }
  };
  finish = () => {
    if (!this.capture || this.finishing) return;
    this.finishing = true;
    clearTimeout(this.timer);
    this.events.state("finishing");
    this.capture.port.postMessage("flush");
    this.timer = setTimeout(() => this.fail(this.generation, "Voice stopped. Check your transcript before sending."), 10_000);
  };
  speak = async (messageId: string) => {
    this.stop();
    const generation = this.generation;
    this.controller = new AbortController();
    this.events.state("preparing");
    this.timer = setTimeout(() => this.fail(generation), 25_000);
    try {
      const response = await this.request({ action: "speech", messageId }, this.controller.signal);
      const blob = await response.blob();
      if (generation !== this.generation) return;
      this.objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(this.objectUrl); this.audio = audio;
      audio.onended = () => { if (generation === this.generation) this.stop(); };
      audio.onerror = () => this.fail(generation);
      await audio.play();
      if (generation !== this.generation) return;
      clearTimeout(this.timer);
      this.events.state("speaking");
      this.timer = setTimeout(this.stop, 90_000);
    } catch { this.fail(generation, "Audio couldn’t play. Your reply is in the chat."); }
  };
}
