import { readFileSync } from "node:fs";
import { automationConfigSchema } from "./types";
export function loadOutageConfig(path?: string) {
  return automationConfigSchema.parse(path ? JSON.parse(readFileSync(path, "utf8")) : {
    scopes: [{ apartmentId: "demo-apartment-courtyard", providerId: "demo-provider", areaId: "berlin-demo" }], sources: [],
  });
}
