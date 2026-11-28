export class Gradium {
  constructor(private config: { apiKey?: string; voiceId?: string }, private transport: typeof fetch = fetch) {}

  async token(signal?: AbortSignal): Promise<{ token: string; expires_at: string }> {
    const response = await this.transport("https://api.gradium.ai/api/api-keys/token", {
      headers: this.headers(), signal: this.signal(signal), cache: "no-store",
    });
    if (!response.ok) throw new Error("Voice unavailable");
    const value = await response.json();
    if (typeof value.token !== "string" || typeof value.expires_at !== "string" || !(Date.parse(value.expires_at) > Date.now())) throw new Error("Voice unavailable");
    return { token: value.token, expires_at: value.expires_at };
  }

  async speak(text: string, signal?: AbortSignal): Promise<Response> {
    const response = await this.transport("https://api.gradium.ai/api/speech/tts", {
      method: "POST", headers: { ...this.headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice_id: this.config.voiceId || "Bla6SbVMczYnOhfK", output_format: "wav", only_audio: true }),
      signal: this.signal(signal), cache: "no-store",
    });
    if (!response.ok || !response.body || !response.headers.get("content-type")?.startsWith("audio/")) throw new Error("Voice unavailable");
    return response;
  }
  private headers() {
    if (!this.config.apiKey) throw new Error("Voice unavailable");
    return { "x-api-key": this.config.apiKey };
  }
  private signal(signal?: AbortSignal) { return AbortSignal.any([AbortSignal.timeout(20_000), ...(signal ? [signal] : [])]); }
}
