import type { Ticket } from "./store";

export type Incident = {
  id: string; apartmentId: string; status: "investigating" | "restored"; version: number;
  updatedAt: number;
  receipts: Record<string, string>;
  scope?: { providerId: string; areaId: string };
  externalReportKey?: string;
  suspected?: boolean;
  recoveryObservedAt?: number;
};
// Manually seeded fictional incident, never inferred from a provider or guest.
export const seededIncidents = (): Record<string, Incident> => ({
  "demo-courtyard-wifi": { id: "demo-courtyard-wifi", apartmentId: "demo-apartment-courtyard", status: "investigating", version: 1, updatedAt: 0, receipts: {} },
});
export function canAssociate(ticket: Ticket, incident: Incident) {
  return !incident.scope && !ticket.urgent && !["resolved", "auto_closed"].includes(ticket.status) && !ticket.incidentId &&
    ticket.apartmentId === incident.apartmentId && incident.status === "investigating" &&
    ticket.attemptedStepIds.includes("network");
}
export function incidentMessage(status: Incident["status"]) {
  return status === "restored"
    ? "Demo support reports the shared Wi-Fi service is restored. Is your Wi-Fi working now?"
    : "Demo support is investigating a shared Wi-Fi outage affecting your apartment. Your request remains open.";
}
