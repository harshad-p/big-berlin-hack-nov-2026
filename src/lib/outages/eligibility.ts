import type { Ticket } from "../support/store";
export function groupingExclusion(ticket: Ticket): string | null {
  if (ticket.urgent) return "Urgent requests need individual help.";
  if (["resolved", "auto_closed"].includes(ticket.status)) return "This request is already closed.";
  if (!ticket.attemptedStepIds.includes("network")) return "No Wi-Fi problem has been established in this chat.";
  if (ticket.outcomes.some((outcome) => outcome.stepId === "power" && outcome.outcome === "no")) {
    return "The router was reported without power. A provider internet outage does not explain that local problem.";
  }
  return null;
}
export function eligible(ticket: Ticket) { return groupingExclusion(ticket) === null; }
