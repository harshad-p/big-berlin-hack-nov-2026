/** Reuse a context unlocked by the guest's Talk click for later network replies. */
export class ReplyAudio {
  private context?: AudioContext;
  private source?: AudioBufferSourceNode;
  private generation = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private reader?: ReadableStreamDefaultReader<Uint8Array>;

  unlock = async (): Promise<boolean> => {
    try {
      if (!this.context || this.context.state === "closed") this.context = new AudioContext();
      // Called synchronously from the user gesture, before any network await.
      await this.context.resume();
      return this.context.state === "running";
    } catch { return false; }
  };
  stop = () => {
    this.generation++;
    void this.reader?.cancel().catch(() => {}); this.reader = undefined;
    for (const source of this.sources) {
      source.onended = null;
      try { source.stop(); } catch { /* Already ended. */ }
      source.disconnect();
    }
    this.sources.clear();
    if (this.source) {
      this.source.onended = null;
      try { this.source.stop(); } catch { /* A source may fail before starting. */ }
      this.source.disconnect(); this.source = undefined;
    }
  };
  private async prepare(generation: number) {
    const context = this.context;
    if (!context || context.state === "closed") throw new Error("Audio needs activation");
    // Safari can leave a previously unlocked output context silent after mic
    // capture changes the hardware session, even while reporting "running".
    // Re-arm that same gesture-unlocked context; do not create a new one here.
    await context.suspend();
    if (generation !== this.generation) return null;
    await context.resume();
    if (generation !== this.generation) return null;
    if (context.state !== "running") throw new Error("Audio needs activation");
    return context;
  }
  // PCM is already generated from an approved reply. Queue samples as they
  // arrive; never wait for the complete utterance or capture during playback.
  playStream = async (stream: ReadableStream<Uint8Array>, sampleRate: number, started: () => void, ended: () => void) => {
    this.stop();
    const generation = this.generation;
    const context = await this.prepare(generation);
    if (!context) return false;
    if (sampleRate !== 48000) throw new Error("Unsupported audio format");
    const reader = stream.getReader(); this.reader = reader;
    let nextAt = context.currentTime + 0.05;
    let remainder = new Uint8Array(0);
    let complete = false; let playing = false;
    const finish = () => { if (complete && !this.sources.size && generation === this.generation) ended(); };
    try {
      while (generation === this.generation) {
        const { value, done } = await reader.read();
        if (generation !== this.generation) return false;
        if (done) break;
        const bytes = new Uint8Array(remainder.length + value.length);
        bytes.set(remainder); bytes.set(value, remainder.length);
        const length = bytes.length - bytes.length % 2;
        remainder = bytes.slice(length);
        if (!length) continue;
        const buffer = context.createBuffer(1, length / 2, sampleRate);
        const samples = buffer.getChannelData(0);
        const data = new DataView(bytes.buffer);
        for (let i = 0; i < samples.length; i++) samples[i] = data.getInt16(i * 2, true) / 32768;
        const source = context.createBufferSource(); source.buffer = buffer;
        this.sources.add(source); source.connect(context.destination);
        source.onended = () => { source.disconnect(); this.sources.delete(source); finish(); };
        const at = Math.max(nextAt, context.currentTime + 0.05);
        source.start(at); nextAt = at + buffer.duration;
        if (!playing) { playing = true; started(); }
      }
      if (remainder.length || !playing) throw new Error("Incomplete audio");
      complete = true; finish();
      return true;
    } catch (error) { if (generation === this.generation) this.stop(); throw error; }
    finally { if (this.reader === reader) this.reader = undefined; reader.releaseLock(); }
  };
  play = async (bytes: ArrayBuffer, ended: () => void) => {
    this.stop();
    const generation = this.generation;
    const context = await this.prepare(generation);
    if (!context) return false;
    const buffer = await context.decodeAudioData(bytes);
    if (generation !== this.generation) return false;
    const source = context.createBufferSource(); this.source = source;
    source.buffer = buffer; source.connect(context.destination);
    source.onended = () => {
      if (generation !== this.generation) return;
      source.disconnect(); this.source = undefined; ended();
    };
    source.start();
    return true;
  };
}
export const replyAudio = new ReplyAudio();
