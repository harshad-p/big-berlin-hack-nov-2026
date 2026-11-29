const wifi = { network: "Courtyard-Guest", password: "WelcomeDemo2026" } as const;

export const apartment = {
  id: "demo-berlin-01",
  name: "Courtyard apartment",
  location: "Berlin · Apartment 4",
  stay: {
    reference: "DEMO-004", arrival: "27 Nov 2026", departure: "30 Nov 2026", guests: 2,
    arrivalDate: "2026-11-27", departureDate: "2026-11-30", timeZone: "Europe/Berlin",
    keyCollection: { collectedAt: "2026-11-27T14:00:00+01:00", source: "fictional-demo" },
  },
  wifi,
  knowledgeVersion: "demo-wifi-2",
  maxSteps: 7,
  sources: {
    "wifi.network": { title: "Wi-Fi details", text: `Fictional demo network: ${wifi.network}. Password: ${wifi.password}. Select this network in your device’s Wi-Fi settings.` },
    "wifi.router": { title: "Router power", text: "The fictional apartment’s router is beside the TV. Check its power light. If the light is off and the socket looks safe, switch on the wall socket once. Do not open the router or touch damaged equipment." },
    "wifi.device": { title: "Approved device check", text: "If the router light is on but Wi-Fi still fails, turn your device’s Wi-Fi off, then back on as one toggle step. Check whether the connection works. Do not factory-reset equipment or change router settings." },
    "support.contact": { title: "Contacting your host", text: "Use the host contact in your booking confirmation. This fictional demo can save requests to a local demo inbox, but has no working host contact or dispatch. Stop if these checks do not help; do not repeat them." },
    "safety.urgent": { title: "Immediate danger", text: "Stop troubleshooting if there is smoke, a burning smell, sparks, exposed wiring, a gas smell, or immediate danger. Move to a safe place. In Germany, call 112 for an emergency. Do not touch unsafe equipment. No one has been contacted by this demo." },
  },
} as const;
export type SourceId = keyof typeof apartment.sources;
