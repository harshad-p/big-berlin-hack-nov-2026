// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { ReplayOutageFeed } from "../src/lib/providers/outage-replay";
const source = { id: "demo", baseUrl: "https://example.test", providerId: "demo", areaId: "demo", componentIds: ["demo"], allowAutoClose: true };
it("keeps the manual outage active until the tester explicitly reports recovery", async () => {
  const directory = mkdtempSync(join(tmpdir(), "m4-replay-"));
  try {
    const path = join(directory, "recovery.json"); writeFileSync(path, "null");
    const feed = new ReplayOutageFeed(1000, path);
    expect((await feed.read(source, 100_000))[0]).toMatchObject({ status: "active", recoveredAt: null });
    writeFileSync(path, "110000");
    expect((await feed.read(source, 120_000))[0]).toMatchObject({ status: "recovered", recoveredAt: 110_000, updatedAt: 110_000 });
    writeFileSync(path, "not JSON"); await expect(feed.read(source, 120_000)).rejects.toThrow();
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
it("preserves the existing timed replay when no manual control is configured", async () => {
  const feed = new ReplayOutageFeed(1000);
  expect((await feed.read(source, 60_000))[0].status).toBe("active");
  expect((await feed.read(source, 61_000))[0]).toMatchObject({ status: "recovered", recoveredAt: 61_000 });
});
