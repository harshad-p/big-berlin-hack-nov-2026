import { randomUUID } from "node:crypto";
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { ChatView, SupportState } from "./types";
import type { Incident } from "./incidents";
import type { AutomationData } from "../outages/types";

export type TicketStatus = "open" | "in_progress" | "awaiting_guest" | "resolved" | "auto_closed";
export type Ticket = {
  id: string; sessionId: string; stayId: string; apartmentId: string;
  summary: string; guestNeed: string; urgent: boolean;
  attemptedStepIds: string[]; outcomes: SupportState["outcomes"];
  status: TicketStatus; owner: string | null; version: number;
  incidentId?: string;
  autoClosure?: { reportKey: string; deadline: number; blocked: boolean; closedAt?: number };
  createdAt: number; updatedAt: number;
  events: { at: number; actor: "guest" | "operator" | "incident" | "automation"; status: TicketStatus; owner: string | null; incidentStatus?: Incident["status"] }[];
};
export type SavedSession = {
  state: SupportState; messages: ChatView["messages"]; reply: ChatView["reply"];
  revision: number; lastMessage: string; touched: number; stayId: string; apartmentId: string;
  receipts: Record<string, { fingerprint: string; view: ChatView }>;
};
export type SupportData = { schema: 1; sessions: Record<string, SavedSession>; tickets: Record<string, Ticket>; incidents?: Record<string, Incident>; automation?: AutomationData };
export interface SupportStore { load(): SupportData; save(data: SupportData): void }
const empty = (): SupportData => ({ schema: 1, sessions: {}, tickets: {} });
export class MemorySupportStore implements SupportStore {
  private data = empty();
  load() { return structuredClone(this.data); }
  save(data: SupportData) { this.data = structuredClone(data); }
}

// Local demo, one Node process and one local filesystem. Sessions and tickets
// commit together; a failed write cannot acknowledge a handover or lose context.
export class FileSupportStore implements SupportStore {
  constructor(private path: string) {}
  load(): SupportData {
    if (!existsSync(this.path)) return empty();
    const data = JSON.parse(readFileSync(this.path, "utf8")) as SupportData;
    if (data.schema !== 1 || !data.sessions || !data.tickets) throw new Error("Unsupported support data");
    return data;
  }
  save(data: SupportData) {
    mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 });
    const temporary = `${this.path}.${randomUUID()}.tmp`;
    let fd: number | undefined;
    try {
      fd = openSync(temporary, "wx", 0o600);
      writeFileSync(fd, JSON.stringify(data));
      fsyncSync(fd);
      closeSync(fd); fd = undefined;
      renameSync(temporary, this.path);
    } finally {
      if (fd !== undefined) closeSync(fd);
      if (existsSync(temporary)) unlinkSync(temporary);
    }
  }
}
