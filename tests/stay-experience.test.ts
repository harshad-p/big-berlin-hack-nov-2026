// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apartment } from "../src/lib/support/apartment";
import { getStayExperience } from "../src/lib/stay-experience";

describe("stay-based welcome and suggestions", () => {
  it.each([
    ["2026-11-26T12:00:00Z", "before", "access"],
    ["2026-11-27T15:00:00Z", "arrival", "hot-water"],
    ["2026-11-28T12:00:00Z", "during", "appliance"],
    ["2026-11-29T12:00:00Z", "departure", "checkout"],
    ["2026-11-30T12:00:00Z", "departure", "luggage"],
    ["2026-12-01T12:00:00Z", "after", "left-behind"],
  ])("selects %s using the apartment's stay calendar", (time, phase, issue) => {
    const result = getStayExperience(apartment.stay, new Date(time));
    expect(result.phase).toBe(phase);
    expect(result.suggestions.some((item) => item.id === issue)).toBe(true);
    expect(result.suggestions.some((item) => item.id === "damage")).toBe(true);
    expect(result.suggestions.filter((item) => item.supported).every((item) => item.id === "wifi")).toBe(true);
    expect(new Set(result.suggestions.map((item) => item.id)).size).toBe(result.suggestions.length);
  });
  it("changes at Berlin midnight rather than UTC midnight", () => {
    expect(getStayExperience(apartment.stay, new Date("2026-11-27T22:59:59Z")).phase).toBe("arrival");
    expect(getStayExperience(apartment.stay, new Date("2026-11-27T23:00:00Z")).phase).toBe("during");
  });
  it("handles calendar days over daylight-saving boundaries", () => {
    const stay = { ...apartment.stay, arrivalDate: "2026-10-24", departureDate: "2026-10-27" };
    expect(getStayExperience(stay, new Date("2026-10-24T22:30:00Z")).phase).toBe("during");
    expect(getStayExperience(stay, new Date("2026-10-25T23:30:00Z")).phase).toBe("departure");
  });
  it("welcomes a one-night stay before showing departure suggestions", () => {
    const stay = { ...apartment.stay, departureDate: "2026-11-28" };
    expect(getStayExperience(stay, new Date("2026-11-27T15:00:00Z")).phase).toBe("arrival");
  });
  it.each([null, { collectedAt: "invalid", source: "fictional-demo" }, { collectedAt: "2026-11-29T13:00:00Z", source: "fictional-demo" }])("does not invent key collection for unavailable or future events: %j", (keyCollection) => {
    const result = getStayExperience({ ...apartment.stay, keyCollection }, new Date("2026-11-28T12:00:00Z"));
    expect(result.keysCollected).toBe(false);
    expect(result.message).not.toContain("collected");
  });
  it("uses the confirmed fictional collection event without claiming physical arrival", () => {
    const result = getStayExperience(apartment.stay, new Date("2026-11-28T12:00:00Z"));
    expect(result.message).toBe("You’ve collected your keys. We’re here if you need a hand.");
    expect(result.message).not.toMatch(/arrived|location/iu);
    expect(getStayExperience(apartment.stay, new Date("2026-12-01T12:00:00Z")).message).not.toContain("collected");
  });
});
