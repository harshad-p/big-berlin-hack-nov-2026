import type { Ticket } from "../support/store";
import type { Incident } from "../support/incidents";
import type { AutomationConfig, AutomationData, GroupingCase, OutageReport } from "./types";
import type { CycleAssessment } from "./monitor";
import { eligible } from "./eligibility";
export { eligible } from "./eligibility";
export function sameScope(a: GroupingCase, b: GroupingCase) {
  return a.scope.providerId === b.scope.providerId && a.scope.areaId === b.scope.areaId && Math.abs(a.createdAt - b.createdAt) <= 3_600_000;
}
export function freshReport(report: OutageReport, data: AutomationData, now: number, pollMs: number) {
  const check = data.checks[report.sourceId];
  return check?.ok && check.reportKeys.includes(report.key) && check.at <= now && now - check.at <= Math.max(pollMs * 2, 30_000);
}
export function transitionAutomation(
  tickets: Record<string, Ticket>, incidents: Record<string, Incident>, data: AutomationData,
  cases: GroupingCase[], config: AutomationConfig, assessments: CycleAssessment[], busy: Set<string>, now: number,
) {
  const changeStatus = (ticket: Ticket, status: Ticket["status"], incidentStatus?: Incident["status"]) => {
    if (ticket.status === status) return;
    ticket.status = status; ticket.version++; ticket.updatedAt = now;
    ticket.events.push({ at: now, actor: "automation", status, owner: ticket.owner, ...(incidentStatus ? { incidentStatus } : {}) });
  };
  for (const assessment of assessments) {
    const ticket = tickets[assessment.id]; const current = cases.find((item) => item.id === assessment.id);
    if (!ticket || !current || ticket.version !== assessment.version || !eligible(ticket) || busy.has(ticket.sessionId)) continue;
    const grouping = assessment.grouping;
    const quotes = [current.guestNeed, ...current.guestMessages];
    if (!quotes.some((quote) => quote.includes(grouping.evidence)) || grouping.evidence.trim().length < 4) continue;
    if (grouping.reportKey && grouping.peerTicketId) continue;
    data.assessments[ticket.id] = { ...grouping, fingerprint: assessment.fingerprint, at: now };
    if (grouping.category !== "upstream_internet" || grouping.confidence < 0.9) continue;
    let incidentId: string | undefined;
    if (grouping.reportKey) {
      const report = data.reports[grouping.reportKey];
      if (!report || report.providerId !== current.scope.providerId || report.areaId !== current.scope.areaId || !freshReport(report, data, now, config.pollMs)) continue;
      if (report.startedAt > ticket.createdAt + 300_000 || (report.recoveredAt !== null && report.recoveredAt < ticket.createdAt - 300_000)) continue;
      incidentId = `external:${report.key}`;
      incidents[incidentId] ??= { id: incidentId, apartmentId: current.scope.apartmentId, scope: { providerId: report.providerId, areaId: report.areaId }, externalReportKey: report.key, status: "investigating", version: 1, updatedAt: now, receipts: {} };
    } else if (grouping.peerTicketId) {
      const peer = cases.find((item) => item.id === grouping.peerTicketId);
      const peerTicket = peer && tickets[peer.id];
      if (!peer || !peerTicket || !eligible(peerTicket) || !sameScope(current, peer)) continue;
      // A peer suggestion is only a suspected cluster; it cannot borrow an external recovery claim.
      const existing = peerTicket.incidentId && incidents[peerTicket.incidentId];
      incidentId = existing && existing.suspected ? existing.id : `cluster:${[ticket.id, peer.id].sort()[0]}`;
      incidents[incidentId] ??= { id: incidentId, apartmentId: current.scope.apartmentId, scope: { providerId: current.scope.providerId, areaId: current.scope.areaId }, suspected: true, status: "investigating", version: 1, updatedAt: now, receipts: {} };
    }
    if (incidentId && ticket.incidentId !== incidentId) {
      ticket.incidentId = incidentId; ticket.version++; ticket.updatedAt = now;
    }
  }
  const sourceById = new Map(config.sources.map((source) => [source.id, source]));
  for (const incident of Object.values(incidents)) {
    if (!incident.externalReportKey || !incident.scope) continue;
    const report = data.reports[incident.externalReportKey];
    const source = report && sourceById.get(report.sourceId);
    const usable = report && source && source.providerId === incident.scope.providerId && source.areaId === incident.scope.areaId && freshReport(report, data, now, config.pollMs);
    if (!usable) { delete incident.recoveryObservedAt; continue; }
    const status = report.status === "recovered" ? "restored" : "investigating";
    if (incident.status !== status) { incident.status = status; incident.version++; incident.updatedAt = now; }
    if (status === "restored") incident.recoveryObservedAt ??= now;
    else delete incident.recoveryObservedAt;
    for (const ticket of Object.values(tickets)) {
      if (ticket.incidentId !== incident.id || ticket.urgent || busy.has(ticket.sessionId) || ticket.status === "resolved") continue;
      if (status === "investigating") {
        if (ticket.status === "auto_closed" || ticket.status === "awaiting_guest") changeStatus(ticket, ticket.owner ? "in_progress" : "open", status);
        if (ticket.autoClosure && !ticket.autoClosure.blocked) delete ticket.autoClosure;
        continue;
      }
      if (ticket.status === "auto_closed" || ticket.autoClosure?.blocked || !eligible(ticket)) continue;
      const deadline = incident.recoveryObservedAt! + config.graceMs;
      // Only explicitly trusted provider-component mappings allow closure; broad reports never do.
      const canClose = report.allowAutoClose && source.allowAutoClose && report.recoveredAt !== null && ticket.createdAt <= report.recoveredAt;
      if (canClose && (!ticket.autoClosure || ticket.autoClosure.deadline !== deadline)) {
        ticket.autoClosure = { reportKey: report.key, deadline, blocked: false }; ticket.version++; ticket.updatedAt = now;
      }
      changeStatus(ticket, "awaiting_guest", status);
      if (canClose && ticket.autoClosure?.deadline === deadline && now >= deadline &&
        ((config.demoMode && config.graceMs === 0) || now > incident.recoveryObservedAt!)) {
        ticket.autoClosure.closedAt = now; changeStatus(ticket, "auto_closed", status);
      }
    }
  }
}
