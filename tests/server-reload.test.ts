// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { approval, proposalFor } from "./helpers/natural";
vi.mock("server-only", () => ({}));

it("loads updated support methods during development without losing the current session", async () => {
  vi.stubEnv("NODE_ENV", "development");
  const directory = mkdtempSync(join(tmpdir(), "support-reload-"));
  vi.stubEnv("SUPPORT_DATA_PATH", join(directory, "support.json"));
  const globals = globalThis as typeof globalThis & { guestSupport?: unknown };
  const previous = globals.guestSupport;
  delete globals.guestSupport;
  try {
    const first = (await import("../src/lib/server")).support;
    const { id } = first.open();
    first.refreshReasoner({ decide: async (input) => proposalFor(input, "unknown"), review: async () => approval });
    Object.setPrototypeOf(first, { ...Object.getPrototypeOf(first), read: () => { throw new Error("old implementation"); } });
    vi.resetModules();
    const { GeminiReasoner } = await import("../src/lib/providers/gemini");
    const updatedProvider = vi.spyOn(GeminiReasoner.prototype, "decide").mockImplementation(async (input) => proposalFor(input, "repeat"));
    vi.spyOn(GeminiReasoner.prototype, "review").mockResolvedValue(approval);
    const refreshed = (await import("../src/lib/server")).support;
    expect(refreshed).toBe(first);
    expect(refreshed.read(id).revision).toBe(0);
    const greeted = await refreshed.send(id, { requestId: crypto.randomUUID(), revision: 0, message: "Could you repeat the welcome?", channel: "voice" });
    expect(greeted.reply.kind).toBe("question");
    const repeated = await refreshed.send(id, { requestId: crypto.randomUUID(), revision: 1, message: "Could you say that again?" });
    expect(updatedProvider).toHaveBeenCalledTimes(1);
    expect(repeated.reply).toEqual(greeted.reply);
    expect(repeated.reply.kind).not.toBe("handover");
    expect(repeated.reply.message).not.toContain("only have Wi-Fi guidance");
  } finally {
    globals.guestSupport = previous;
    rmSync(directory, { recursive: true, force: true });
    vi.unstubAllEnvs(); vi.resetModules();
  }
});
