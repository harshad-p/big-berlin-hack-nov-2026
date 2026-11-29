import { createHash } from "node:crypto";
import type { SupportService } from "../support/service";
import { groupingSchema, type AutomationConfig, type IncidentGrouper, type OutageFeed, type OutageReport, type SourceCheck, type Grouping } from "./types";
export type CycleAssessment = { id: string; version: number; fingerprint: string; grouping: Grouping };
export class OutageMonitor {
  private busy = false;
  private queued = false;
  private sourceQueue: Promise<void> = Promise.resolve();
  private timer?: ReturnType<typeof setInterval>;
  constructor(private service: SupportService, private feed: OutageFeed, private grouper: IncidentGrouper, readonly config: AutomationConfig, private now = Date.now) {}
  refresh() {
    const work = this.sourceQueue.catch(() => {}).then(async () => {
      const reports: OutageReport[] = []; const checks: Record<string, SourceCheck> = {};
      // Independent bounded source reads; one failed source cannot certify recovery.
      const results = await Promise.allSettled(this.config.sources.map(async (source) => {
        const at = this.now(); const values = await this.feed.read(source, at);
        return { source, at, values };
      }));
      results.forEach((result, index) => {
        const source = this.config.sources[index];
        if (result.status === "fulfilled") {
          reports.push(...result.value.values); checks[source.id] = { at: result.value.at, ok: true, reportKeys: result.value.values.map((r) => r.key) };
        } else checks[source.id] = { at: this.now(), ok: false, reportKeys: [] };
      });
      // Source persistence is independent of model availability and guest activity.
      for (const check of Object.values(checks)) check.expiresAt = check.at + Math.max(this.config.pollMs * 2, 30_000);
      this.service.recordOutageReports(reports, checks, Math.max(this.config.pollMs * 2, 30_000));
      // Recovery is applied before (and independently of) slow AI grouping.
      this.service.applyOutageAutomation(this.config, []);
    });
    this.sourceQueue = work;
    return work;
  }
  requestTick() {
    if (this.busy) {
      this.queued = true;
      void this.refresh().catch(() => {});
    } else void this.tick().catch(() => {});
  }
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.refresh();
      const snapshot = this.service.outageSnapshot(this.config);
      const assessments: CycleAssessment[] = [];
      const pending = snapshot.cases.slice(0, 10);
      // Two independent cases can be authored/reviewed together, with bounded concurrency.
      for (let offset = 0; offset < pending.length; offset += 2) {
        await Promise.all(pending.slice(offset, offset + 2).map(async (ticket) => {
          const peers = snapshot.cases.filter((peer) => peer.id !== ticket.id && peer.scope.providerId === ticket.scope.providerId && peer.scope.areaId === ticket.scope.areaId && Math.abs(peer.createdAt - ticket.createdAt) <= 3_600_000).slice(0, 10);
          const candidates = snapshot.reports.filter((report) => report.providerId === ticket.scope.providerId && report.areaId === ticket.scope.areaId && report.startedAt <= ticket.createdAt + 300_000 && (report.recoveredAt === null || report.recoveredAt >= ticket.createdAt - 300_000));
          const input = { ticket, peers, reports: candidates };
          const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
          if (snapshot.assessments[ticket.id]?.fingerprint === fingerprint) return;
          if (!peers.length && !candidates.length) return;
          try {
            const signal = AbortSignal.timeout(12_000);
            const raw = await Promise.race([this.grouper.group(input, signal), new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new Error("Grouping timeout")), { once: true }))]);
            const parsed = groupingSchema.safeParse(raw);
            if (parsed.success) assessments.push({ id: ticket.id, version: ticket.version, fingerprint, grouping: parsed.data });
          } catch { /* No grouping or closure is inferred from model failure. */ }
        }));
      }
      this.service.applyOutageAutomation(this.config, assessments);
    } finally {
      this.busy = false;
      if (this.queued) { this.queued = false; this.requestTick(); }
    }
  }
  start() {
    if (this.timer) return;
    void this.tick().catch(() => {});
    this.timer = setInterval(() => this.requestTick(), this.config.pollMs);
    this.timer.unref?.();
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = undefined; this.queued = false; }
}
