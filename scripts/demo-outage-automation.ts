import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ChatView } from "../src/lib/support/types";
import { createInterface } from "node:readline/promises";
const directory = await mkdtemp(join(tmpdir(), "m4-automatic-demo-"));
const port = Number(process.argv.find((argument) => argument.startsWith("--port="))?.slice(7) ?? 3215);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid demo port");
const origin = `http://127.0.0.1:${port}`;
const token = "isolated-m4-automation-demo-token";
const manual = process.argv.includes("--manual");
const recoveryPath = join(directory, "recovery.json");
const cookieName = `guest-support-m4-${randomUUID()}`;
let child: ChildProcess | undefined;
const config = { scopes: [{ apartmentId: "demo-apartment-courtyard", providerId: "fictional-broadband", areaId: "berlin-demo" }], sources: [{ id: "fictional-replay", baseUrl: "https://example.test", providerId: "fictional-broadband", areaId: "berlin-demo", componentIds: ["demo-broadband"], allowAutoClose: true }], demoMode: manual, graceMs: manual ? 0 : 60_000, pollMs: manual ? 2000 : 30_000 };
async function call(path: string, cookie = "", body?: object) {
  const response = await fetch(`${origin}${path}`, { method: body ? "POST" : "GET", headers: { Cookie: cookie, Origin: origin, ...(body ? { "Content-Type": "application/json" } : {}), ...(path.startsWith("/api/operator") ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal(response.status, 200, `${path} returned ${response.status}`);
  return { value: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] ?? cookie };
}
async function stop() {
  if (child && child.exitCode === null) {
    const done = new Promise<void>((resolve) => child!.once("exit", () => resolve())); child.kill("SIGTERM"); await done;
  }
}
try {
  await writeFile(join(directory, "config.json"), JSON.stringify(config));
  await writeFile(recoveryPath, "null");
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, SUPPORT_DATA_PATH: join(directory, "support.json"), SUPPORT_COOKIE_NAME: cookieName, OPERATOR_TOKEN: token, GRADIUM_API_KEY: "", OUTAGE_AUTOMATION_ENABLED: "true", OUTAGE_CONFIG_PATH: join(directory, "config.json"), OUTAGE_DEMO_REPLAY: "true", OUTAGE_DEMO_FAST: manual ? "true" : "false", OUTAGE_REPLAY_STARTED_AT: String(Date.now()), OUTAGE_REPLAY_CONTROL_PATH: manual ? recoveryPath : "" } });
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error("Demo server exited");
    try { if ((await fetch(origin)).ok) break; } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (manual) {
    console.log(`Manual M4 demo: ${origin}\nOperator view: ${origin}/operator\nDisposable operator token: ${token}\nNo guests or tickets have been created. Use normal and private browser windows for two separate guests.\nThe fictional outage stays active until you press Enter below. AI grouping starts as soon as a case is saved; no operator linking is needed.\nFor the provider-outage demo, report connected Wi-Fi with no internet, then choose Get help. Local router faults remain separate.`);
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    const controller = new AbortController();
    const interrupt = () => controller.abort();
    process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
    try {
      await terminal.question("Create both guest cases and wait for AI grouping, then press Enter to simulate provider recovery: ", { signal: controller.signal });
      await writeFile(`${recoveryPath}.next`, JSON.stringify(Date.now()));
      await rename(`${recoveryPath}.next`, recoveryPath);
      console.log("Fictional provider recovery reported. Linked eligible demo cases close immediately; the live view shows the saved change within two seconds.");
      const started = Date.now();
      while (Date.now() - started < 10_000) {
        const board = (await call("/api/operator?board=1")).value as { tickets: { incidentId?: string; status: string }[] };
        const linked = board.tickets.filter((ticket) => ticket.incidentId?.startsWith("external:") && ticket.status !== "resolved");
        if (linked.length && linked.every((ticket) => ticket.status === "auto_closed")) {
          console.log(`Confirmed: ${linked.length} linked case(s) automatically closed. Use guest Check update → Problem returned to reopen one.`); break;
        }
        if (!linked.length) { console.log("No cases are linked to the provider outage yet. Check the reason shown on each ticket; local faults remain open."); break; }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      await terminal.question("Press Enter again to stop and remove the temporary demo data: ", { signal: controller.signal });
    } catch (error) { if (!controller.signal.aborted) throw error; }
    finally { terminal.close(); process.off("SIGINT", interrupt); process.off("SIGTERM", interrupt); }
  } else {
  const cookies: string[] = []; const before: ChatView[] = [];
  for (let i = 0; i < 2; i++) {
    const session = await call("/api/chat"); cookies.push(session.cookie);
    let view: ChatView = (await call("/api/chat", session.cookie, { requestId: randomUUID(), revision: 0, message: "My phone and laptop both connect to Wi-Fi but no websites load on either device." })).value;
    const help = view.reply.quickReplies.find((button) => button.id === "human"); assert.ok(help);
    view = (await call("/api/chat", session.cookie, { requestId: randomUUID(), revision: view.revision, message: help.label, quickReplyId: help.id })).value;
    assert.equal(view.ticket?.status, "open"); before.push(view);
  }
  console.log("Two fictional cases created at http://127.0.0.1:3215. Waiting for background AI grouping and timed replay recovery; no operator mutations or guest closure actions.");
  const transitions: { elapsedMs: number; statuses: string[]; incidentIds: (string | undefined)[] }[] = [];
  const started = Date.now(); let last = ""; let final: ChatView[] = [];
  while (Date.now() - started < 240_000) {
    final = await Promise.all(cookies.map(async (cookie) => (await call("/api/chat", cookie)).value as ChatView));
    const statuses = final.map((view) => view.ticket!.status);
    const incidentIds = final.map((view) => view.ticket?.incident?.id);
    const state = JSON.stringify({ statuses, incidentIds });
    if (state !== last) { transitions.push({ elapsedMs: Date.now() - started, statuses, incidentIds }); last = state; console.log(`Confirmed states: ${statuses.join(" / ")}`); }
    if (statuses.every((status) => status === "auto_closed")) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.ok(final.every((view) => view.ticket?.status === "auto_closed"), "Background closure did not complete");
  assert.equal(final[0].ticket!.incident!.id, final[1].ticket!.incident!.id);
  final.forEach((view, index) => { assert.deepEqual(view.messages, before[index].messages); assert.equal(view.revision, before[index].revision); });
  const returned = final[0].reply.quickReplies.find((button) => button.id === "still_broken")!;
  const reopened: ChatView = (await call("/api/chat", cookies[0], { requestId: randomUUID(), revision: final[0].revision, message: returned.label, quickReplyId: returned.id })).value;
  assert.equal(reopened.ticket!.id, final[0].ticket!.id); assert.equal(reopened.ticket!.status, "open");
  const report = { date: "2026-11-29", result: "passed", mode: "Production Next.js startup monitor, real Gemini conversation/grouping/audit, fictional replay feed, real 60-second grace, 30-second polling", transitions, closure: { operatorMutations: 0, guestClosureActions: 0, statuses: final.map((view) => view.ticket!.status), historyAndRevisionPreserved: true }, reopening: { sameTicket: true, status: reopened.ticket!.status }, limits: "Fictional external outage timeline; separate public-source verification in m4-automation-live.json. Not evidence of a real apartment outage." };
  await writeFile("docs/verification/m4-automation-http.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log("PASS: background process grouped and closed both cases automatically; guest recurrence reopened the same case.");
  if (process.argv.includes("--browser")) {
    console.log("Isolated review server retained for browser check; Ctrl-C cleans up.");
    await new Promise<void>((resolve) => { process.once("SIGINT", resolve); process.once("SIGTERM", resolve); });
  }
  }
} finally { await stop(); await rm(directory, { recursive: true, force: true }); }
