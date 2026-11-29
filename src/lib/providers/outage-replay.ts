import type { OutageFeed, OutageReport, OutageSource } from "../outages/types";
import { readFileSync } from "node:fs";
import { z } from "zod";
// Explicit fictional demo adapter. Never presented as a live provider outage.
export class ReplayOutageFeed implements OutageFeed {
  constructor(private startedAt: number, private recoveryPath?: string) { if (!Number.isFinite(startedAt)) throw new Error("Replay start time required"); }
  async read(source: OutageSource, now: number): Promise<OutageReport[]> {
    const recoveredAt = this.recoveryPath
      ? z.number().int().nonnegative().nullable().parse(JSON.parse(readFileSync(this.recoveryPath, "utf8")))
      : this.startedAt + 60_000;
    const recovered = recoveredAt !== null && now >= recoveredAt;
    return [{ key: `${source.id}:fictional-berlin-outage`, sourceId: source.id, externalId: "fictional-berlin-outage",
      providerId: source.providerId, areaId: source.areaId,
      title: "Fictional broadband outage in the Berlin demo area",
      detail: "Fictional replay: connected Wi-Fi devices cannot access websites because the shared broadband service is interrupted. Multiple devices and apartments are affected.",
      status: recovered ? "recovered" : "active", startedAt: this.startedAt, updatedAt: recovered ? recoveredAt : this.startedAt,
      recoveredAt: recovered ? recoveredAt : null, observedAt: now, allowAutoClose: source.allowAutoClose, url: "https://example.test/fictional-outage",
    }];
  }
}
