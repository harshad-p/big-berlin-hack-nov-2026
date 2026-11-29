import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ChatView } from "../src/lib/support/types";
import type { Ticket } from "../src/lib/support/store";

// Explicit running-production HTTP demo. No provider keys or live API calls.
const directory = await mkdtemp(join(tmpdir(), "m3-ticket-http-"));
const token = randomUUID();
const origin = "http://127.0.0.1:3213";
let processHandle: ChildProcess | undefined;
let cookie = "";
const report: Record<string, unknown> = { date: "2026-11-29", mode: "Production HTTP, providers disabled, fictional data" };
async function start() {
  processHandle = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3213"], {
    cwd: process.cwd(), stdio: "ignore", env: { ...process.env, GEMINI_API_KEY: "", GRADIUM_API_KEY: "", OPERATOR_TOKEN: token, SUPPORT_DATA_PATH: join(directory, "support.json") },
  });
  for (let attempt = 0; attempt < 120; attempt++) {
    if (processHandle.exitCode !== null) throw new Error("Demo server exited");
    try { if ((await fetch(`${origin}/api/operator`, { headers: { Authorization: `Bearer ${token}` } })).ok) return; } catch { /* startup */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Demo server did not start");
}
async function stop() {
  const child = processHandle;
  if (child && child.exitCode === null) {
    const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
    child.kill("SIGTERM"); await exited;
  }
  processHandle = undefined;
}
async function call(path: string, body?: unknown, operator = false) {
  const response = await fetch(`${origin}${path}`, { method: body ? "POST" : "GET", headers: { Origin: origin, Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}), ...(operator ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal(response.status, 200, `${path} should succeed`);
  assert.equal(response.headers.get("cache-control"), "no-store");
  if (response.headers.has("set-cookie")) cookie = response.headers.get("set-cookie")!.split(";")[0];
  return response.json();
}
try {
  await start();
  let view: ChatView = await call("/api/chat");
  for (const choice of ["wifi", "no", "yes", "done", "still_broken"]) {
    const button = view.reply.quickReplies.find((item) => item.id === choice)!;
    view = await call("/api/chat", { requestId: randomUUID(), revision: view.revision, message: button.label, quickReplyId: choice, channel: choice === "wifi" ? "voice" : "text" });
  }
  assert.equal(view.ticket?.status, "open");
  const ticketId = view.ticket!.id;
  let tickets: (Ticket & { messages: ChatView["messages"] })[] = await call("/api/operator", undefined, true);
  assert.equal(tickets.length, 1); assert.deepEqual(tickets[0].messages, view.messages);
  assert.deepEqual(tickets[0].attemptedStepIds, ["network", "power", "wifi_toggle", "check"]);
  report.handover = { view, ticket: tickets[0] };
  const forbidden = await fetch(`${origin}/api/operator`, { headers: { Cookie: cookie } });
  assert.equal(forbidden.status, 403); report.guestCannotReadInbox = true;
  const fixed = view.reply.quickReplies.find((item) => item.id === "fixed")!;
  view = await call("/api/chat", { requestId: randomUUID(), revision: view.revision, message: fixed.label, quickReplyId: "fixed" });
  tickets = await call("/api/operator", undefined, true);
  assert.equal(tickets[0].status, "resolved"); report.guestResolvedBeforeOperator = true;
  const returned = view.reply.quickReplies.find((item) => item.id === "still_broken")!;
  const retry = { requestId: randomUUID(), revision: view.revision, message: returned.label, quickReplyId: "still_broken" };
  view = await call("/api/chat", retry);
  assert.equal(view.ticket!.id, ticketId); assert.equal(view.ticket!.status, "open");
  tickets = await call("/api/operator", undefined, true);
  let ticket: Ticket = await call("/api/operator", { id: ticketId, version: tickets[0].version, owner: "Fictional demo operator", status: "in_progress" }, true);
  ticket = await call("/api/operator", { id: ticketId, version: ticket.version, owner: ticket.owner, status: "awaiting_guest" }, true);
  assert.equal((await call("/api/chat")).ticket.status, "awaiting_guest");
  report.operatorUpdate = { status: ticket.status, owner: ticket.owner };
  await stop(); await start();
  const restored: ChatView = await call("/api/chat");
  assert.equal(restored.ticket!.id, ticketId); assert.equal(restored.ticket!.status, "awaiting_guest");
  assert.deepEqual(restored.messages, view.messages);
  const duplicate: ChatView = await call("/api/chat", retry);
  assert.equal(duplicate.revision, view.revision);
  assert.equal((await call("/api/operator", undefined, true)).length, 1);
  report.processRestart = { historyPreserved: true, ticketPreserved: true, retryDeduplicated: true };
  report.result = "passed";
  await writeFile("docs/verification/m3-tickets-http.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log("M3 HTTP demo passed: handover, operator context, guest resolution, reopening, ownership, restart and retry deduplication.");
} finally { await stop(); await rm(directory, { recursive: true, force: true }); }
