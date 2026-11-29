import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ChatView } from "../src/lib/support/types";
import type { Ticket } from "../src/lib/support/store";
import type { Incident } from "../src/lib/support/incidents";
const directory = await mkdtemp(join(tmpdir(), "m4-outages-http-"));
const origin = "http://127.0.0.1:3214";
// Isolated fictional demo token; never used with the user's existing inbox.
const token = "m4-isolated-browser-demo-operator";
let child: ChildProcess | undefined;
async function start() {
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3214"], {
    stdio: "ignore", env: { ...process.env, GEMINI_API_KEY: "", GRADIUM_API_KEY: "", OPERATOR_TOKEN: token, SUPPORT_DATA_PATH: join(directory, "support.json") },
  });
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error("Isolated server exited");
    try { if ((await fetch(`${origin}/api/operator`, { headers: { Authorization: `Bearer ${token}` } })).ok) return; } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Isolated server did not start");
}
async function stop() {
  if (child && child.exitCode === null) {
    const exited = new Promise<void>((resolve) => child!.once("exit", () => resolve()));
    child.kill("SIGTERM"); await exited;
  }
  child = undefined;
}
async function call(path: string, body?: unknown, cookie = "", operator = false, expected = 200) {
  const response = await fetch(`${origin}${path}`, { method: body ? "POST" : "GET", headers: { Origin: origin, Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}), ...(operator ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal(response.status, expected); assert.equal(response.headers.get("cache-control"), "no-store");
  return { value: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] ?? cookie };
}
async function choice(cookie: string, id: string) {
  const view: ChatView = (await call("/api/chat", undefined, cookie)).value;
  const button = view.reply.quickReplies.find((item) => item.id === id)!; assert.ok(button);
  return (await call("/api/chat", { requestId: randomUUID(), revision: view.revision, message: button.label, quickReplyId: button.id }, cookie)).value as ChatView;
}
try {
  await start();
  const cookies: string[] = []; const ticketIds: string[] = [];
  for (let index = 0; index < 2; index++) {
    const { cookie } = await call("/api/chat"); cookies.push(cookie);
    await choice(cookie, "wifi"); const view = await choice(cookie, "human"); ticketIds.push(view.ticket!.id);
  }
  const board: { tickets: Ticket[]; incidents: Incident[] } = (await call("/api/operator?board=1", undefined, "", true)).value;
  const incident = board.incidents[0];
  for (const ticket of board.tickets) await call("/api/operator", { action: "associate", id: ticket.id, version: ticket.version, incidentId: incident.id }, "", true);
  const before: ChatView = (await call("/api/chat", undefined, cookies[0])).value;
  assert.equal(before.ticket!.status, "open"); assert.equal(before.ticket!.incident!.status, "investigating");
  const event = { action: "incident", id: incident.id, version: incident.version, status: "restored", eventId: randomUUID() };
  await call("/api/operator", event, "", true);
  const after: ChatView = (await call("/api/chat", undefined, cookies[0])).value;
  assert.equal(after.ticket!.status, "awaiting_guest"); assert.deepEqual(after.messages, before.messages);
  const confirmed = await choice(cookies[0], "fixed"); assert.equal(confirmed.ticket!.status, "resolved");
  const other: ChatView = (await call("/api/chat", undefined, cookies[1])).value; assert.equal(other.ticket!.status, "awaiting_guest");
  const broken = await choice(cookies[1], "still_broken"); assert.equal(broken.ticket!.status, "open");
  await call("/api/operator", event, "", true);
  await call("/api/operator", { ...event, eventId: randomUUID() }, "", true, 409);
  await call("/api/operator", { ...event, status: "investigating" }, "", true, 400);
  await call("/api/operator", event, cookies[1], false, 403);
  await stop(); await start();
  assert.deepEqual((await call("/api/chat", undefined, cookies[0])).value, confirmed);
  assert.deepEqual((await call("/api/chat", undefined, cookies[1])).value, broken);
  await call("/api/operator", event, "", true);
  const reopened = await choice(cookies[0], "still_broken"); assert.equal(reopened.ticket!.id, ticketIds[0]); assert.equal(reopened.ticket!.status, "open");
  const report = { date: "2026-11-29", mode: "Isolated production HTTP; fictional guests; providers disabled", result: "passed", association: { preservedOpen: true, incident: incident.id }, restoration: { status: after.ticket!.status, message: after.ticket!.incident!.message, historyPreserved: true }, perGuest: { confirmingGuest: confirmed.ticket!.status, otherGuestBeforeReply: other.ticket!.status, otherGuestAfterStillBroken: broken.ticket!.status, sameCaseReopened: reopened.ticket!.id === ticketIds[0] }, duplicateAndStaleEvents: "passed including restart", authorization: "guest incident mutation rejected", restart: "both guest views, associations and incident retained" };
  await writeFile("docs/verification/m4-outages-http.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log("M4 HTTP checks passed: association, restoration, individual confirmation, still broken, duplicate/stale events, restart and reopening.");
  if (process.argv.includes("--browser")) {
    console.log("Isolated browser demo ready at http://127.0.0.1:3214; Ctrl-C cleans up.");
    await new Promise<void>((resolve) => { process.once("SIGINT", resolve); process.once("SIGTERM", resolve); });
  }
} finally { await stop(); await rm(directory, { recursive: true, force: true }); }
