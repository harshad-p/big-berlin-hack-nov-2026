export type StayPhase = "before" | "arrival" | "during" | "departure" | "after";
export type Issue = { id: string; label: string; supported: boolean };
type Stay = {
  arrivalDate: string;
  departureDate: string;
  timeZone: string;
  keyCollection?: { collectedAt: string; source: string } | null;
};
const wifi: Issue = { id: "wifi", label: "Wi-Fi won’t connect", supported: true };
const damage: Issue = { id: "damage", label: "Something damaged", supported: false };
const suggestions: Record<StayPhase, Issue[]> = {
  before: [{ id: "access", label: "Getting inside", supported: false }, wifi, damage],
  arrival: [{ id: "access", label: "Can’t get inside", supported: false }, wifi, { id: "hot-water", label: "No hot water", supported: false }, damage],
  during: [wifi, { id: "hot-water", label: "No hot water", supported: false }, { id: "heating", label: "Heating or cooling", supported: false }, { id: "appliance", label: "Appliance not working", supported: false }, damage],
  departure: [{ id: "checkout", label: "Checkout instructions", supported: false }, { id: "luggage", label: "Leaving luggage", supported: false }, { id: "left-behind", label: "Something left behind", supported: false }, damage],
  after: [{ id: "left-behind", label: "Something left behind", supported: false }, damage],
};
export const allIssues: Issue[] = [...new Map(Object.values(suggestions).flat().map((issue) => [issue.id, issue])).values()];

export function getStayExperience(stay: Stay, now: Date) {
  // Use the apartment's calendar day, including across daylight-saving changes.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: stay.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const untilDeparture = (Date.parse(stay.departureDate) - Date.parse(today)) / 86_400_000;
  const phase: StayPhase = today < stay.arrivalDate ? "before"
    : today > stay.departureDate ? "after"
    : today === stay.arrivalDate ? "arrival"
    : untilDeparture <= 1 ? "departure" : "during";
  const collectionTime = Date.parse(stay.keyCollection?.collectedAt ?? "");
  const keysCollected = Number.isFinite(collectionTime) && collectionTime <= now.getTime() && phase !== "after";
  return {
    phase,
    keysCollected,
    title: phase === "before" ? "Your stay is coming up." : phase === "after" ? "Thanks for staying." : "Welcome to your stay.",
    message: keysCollected ? "You’ve collected your keys. We’re here if you need a hand."
      : "Your apartment guide and stay support are here whenever you need them.",
    suggestions: suggestions[phase],
  };
}
