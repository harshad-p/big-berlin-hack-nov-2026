/** Reuse a context unlocked by the guest's Talk click for later network replies. */
export class ReplyAudio {
  private context?: AudioContext;
  private source?: AudioBufferSourceNode;
  private generation = 0;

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
    if (this.source) {
      this.source.onended = null;
      try { this.source.stop(); } catch { /* A source may fail before starting. */ }
      this.source.disconnect(); this.source = undefined;
    }
  };
  play = async (bytes: ArrayBuffer, ended: () => void) => {
    this.stop();
    const generation = this.generation;
    const context = this.context;
    if (!context || context.state !== "running") throw new Error("Audio needs activation");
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
