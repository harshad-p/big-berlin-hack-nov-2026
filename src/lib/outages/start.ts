import "server-only";
import { watch } from "node:fs";
import { basename, dirname } from "node:path";
import { support } from "../server";
import { GeminiReasoner, DEFAULT_GEMINI_MODEL } from "../providers/gemini";
import { ReplayOutageFeed } from "../providers/outage-replay";
import { StatuspageFeed } from "../providers/statuspage";
import { loadOutageConfig } from "./config";
import { OutageMonitor } from "./monitor";
const globals = globalThis as typeof globalThis & { outageMonitor?: OutageMonitor };
export function startOutageMonitor() {
  if (globals.outageMonitor) return globals.outageMonitor;
  // A bad configuration fails startup; it is never silently replaced with healthy status.
  const config = loadOutageConfig(process.env.OUTAGE_CONFIG_PATH);
  if (config.demoMode && process.env.OUTAGE_DEMO_REPLAY !== "true") throw new Error("Fast demo timing requires the fictional replay adapter");
  const grouper = new GeminiReasoner({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, reviewModel: process.env.GEMINI_REVIEW_MODEL });
  const monitor = new OutageMonitor(support, process.env.OUTAGE_DEMO_REPLAY === "true" ? new ReplayOutageFeed(Number(process.env.OUTAGE_REPLAY_STARTED_AT), process.env.OUTAGE_REPLAY_CONTROL_PATH) : new StatuspageFeed(), grouper, config);
  globals.outageMonitor = monitor;
  if (config.demoMode) support.onOutageChange(() => monitor.requestTick());
  if (config.demoMode && process.env.OUTAGE_REPLAY_CONTROL_PATH) {
    const control = process.env.OUTAGE_REPLAY_CONTROL_PATH;
    // Watch the directory so an atomic replacement keeps the watcher attached.
    const watcher = watch(dirname(control), (_event, file) => {
      if (file?.toString() === basename(control)) monitor.requestTick();
    });
    watcher.unref();
  }
  monitor.start();
  return monitor;
}
