import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { Gradium } from "../src/lib/providers/gradium";
import { geminiModels, GeminiReasoner } from "../src/lib/providers/gemini";
import { SupportService } from "../src/lib/support/service";
import { Transcript, isTurnEnd } from "../src/lib/voice/client";

const gradium = new Gradium({ apiKey: process.env.GRADIUM_API_KEY, voiceId: process.env.GRADIUM_VOICE_ID });
const support = new SupportService(new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL, repairModel: process.env.GEMINI_REPAIR_MODEL }));

const useVad = process.argv.includes("--vad");
const natural = process.argv.includes("--natural");
const latency = process.argv.includes("--latency");
async function transcribe(text: string) {
  let audio = Buffer.from(await (await gradium.speak(text)).arrayBuffer());
  let inputFormat = "wav";
  if (useVad) {
    const rate = audio.readUInt32LE(24);
    if (audio.toString("ascii", 0, 4) !== "RIFF" || audio.readUInt16LE(20) !== 1 || audio.readUInt16LE(22) !== 1 || audio.readUInt16LE(34) !== 16) throw new Error("Expected mono PCM WAV");
    let offset = 12;
    while (offset + 8 < audio.length && audio.toString("ascii", offset, offset + 4) !== "data") offset += 8 + audio.readUInt32LE(offset + 4) + (audio.readUInt32LE(offset + 4) % 2);
    if (offset + 8 >= audio.length) throw new Error("No WAV data");
    const size = audio.readUInt32LE(offset + 4);
    audio = Buffer.concat([audio.subarray(offset + 8, offset + 8 + size), Buffer.alloc(rate * 2 * 4)]);
    inputFormat = `pcm_${rate}`;
  }
  const { token } = await gradium.token();
  return new Promise<string>((resolve, reject) => {
    const socket = new WebSocket(`wss://api.gradium.ai/api/speech/asr?token=${encodeURIComponent(token)}`);
    const transcript = new Transcript();
    const timer = setTimeout(() => { socket.close(); reject(new Error("timeout")); }, 30_000);
    let done = false; let ending = false;
    const finish = (error?: Error) => {
      if (done) return; done = true; clearTimeout(timer); socket.close();
      if (error) reject(error); else resolve(transcript.finish() ?? "");
    };
    socket.onopen = () => socket.send(JSON.stringify({ type: "setup", model_name: "default", input_format: inputFormat, json_config: { language: "en" } }));
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data));
        if (message.type === "ready") {
          for (let offset = 0; offset < audio.length; offset += 16384) socket.send(JSON.stringify({ type: "audio", audio: audio.subarray(offset, offset + 16384).toString("base64") }));
          if (!useVad) socket.send(JSON.stringify({ type: "end_of_stream" }));
        } else if (message.type === "text") transcript.text(message);
        else if (useVad && !ending && transcript.value() && isTurnEnd(message)) {
          ending = true; socket.send(JSON.stringify({ type: "end_of_stream" }));
        }
        else if (message.type === "end_of_stream") finish();
        else if (message.type === "error") finish(new Error("STT rejected audio"));
      } catch { finish(new Error("STT invalid response")); }
    };
    socket.onerror = () => finish(new Error("STT connection failed"));
    socket.onclose = () => { if (!done) finish(new Error("STT closed early")); };
  });
}

if (!process.env.GRADIUM_API_KEY || !process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
  console.error("Not run: configure GRADIUM_API_KEY, GEMINI_API_KEY and GEMINI_MODEL in .env.local.");
  process.exitCode = 1;
} else {
  try {
    const { id } = support.open();
    const turns = [];
    for (const [spoken, expected] of [["The apartment Wi-Fi is not working.", "network"], ["Yes, I can see that network.", "connect"]]) {
      const transcript = await transcribe(spoken);
      if (!transcript) throw new Error("Empty transcription");
      const responseStarted = Date.now();
      const view = await support.send(id, { requestId: randomUUID(), revision: support.read(id).revision, message: transcript, channel: "voice" });
      if (view.reply.stepId !== expected) throw new Error("Unexpected grounded step");
      const validatedAt = Date.now();
      const response = await gradium.speak(view.reply.message, undefined, latency ? "pcm_48000" : "wav");
      const reader = response.body!.getReader();
      let firstAudioAt: number | undefined; let audioBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.length) firstAudioAt ??= Date.now();
        audioBytes += value.length;
      }
      const completeAt = Date.now();
      if (audioBytes < 44 || !firstAudioAt) throw new Error("Empty output audio");
      turns.push({ channel: "voice", transcript, reply: view.reply.message, stepId: view.reply.stepId, audioBytes, format: latency ? "pcm_48000" : "wav", validatedReplyMs: validatedAt - responseStarted, firstAudioMs: firstAudioAt - validatedAt, synthesisCompleteMs: completeAt - validatedAt, finalTranscriptToFirstAudioMs: firstAudioAt - responseStarted, finalTranscriptToCompleteAudioMs: completeAt - responseStarted });
    }
    const view = support.read(id);
    const button = view.reply.quickReplies.find((item) => item.id === "still_broken")!;
    const continued = await support.send(id, { requestId: randomUUID(), revision: view.revision, message: button.label, quickReplyId: "still_broken", channel: "text" });
    if (continued.reply.stepId !== "power") throw new Error("Text continuation lost context");
    turns.push({ channel: "text", transcript: button.label, reply: continued.reply.message, stepId: continued.reply.stepId, audioBytes: 0 });
    await writeFile(new URL(latency ? "../docs/verification/m2-voice-latency.json" : natural ? "../docs/verification/m2-voice-natural.json" : useVad ? "../docs/verification/m2-voice-vad.json" : "../docs/verification/m2-voice.json", import.meta.url), JSON.stringify({ checkedAt: new Date().toISOString(), models: geminiModels({ model: process.env.GEMINI_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL, repairModel: process.env.GEMINI_REPAIR_MODEL }), source: "Gradium-generated fictional input audio; no physical microphone or listening check", passed: true, turnDetection: useVad ? "Gradium VAD, 2s horizon > 0.65" : "explicit EOS", turns }, null, 2) + "\n");
    console.log("PASS: two live Gradium → Gemini → Gradium turns, followed by text at the next approved step. No raw audio saved.");
  } catch {
    console.error("FAIL: live voice check did not complete. No credentials or raw provider errors logged.");
    process.exitCode = 1;
  }
}
