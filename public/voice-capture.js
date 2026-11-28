// 80ms mono PCM frames; audio is sent only while the user is recording.
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super(); this.samples = []; this.stopped = false;
    this.port.onmessage = () => { this.stopped = true; this.flush(); this.port.postMessage("flushed"); };
  }
  flush() {
    if (!this.samples.length) return;
    const bytes = new ArrayBuffer(this.samples.length * 2);
    const view = new DataView(bytes);
    this.samples.forEach((sample, i) => view.setInt16(i * 2, sample < 0 ? sample * 32768 : sample * 32767, true));
    this.port.postMessage(bytes, [bytes]); this.samples = [];
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (input && !this.stopped) for (const value of input) {
      this.samples.push(Math.max(-1, Math.min(1, value)));
      if (this.samples.length >= sampleRate * 0.08) {
        this.flush();
      }
    }
    return true;
  }
}
registerProcessor("voice-capture", VoiceCapture);
