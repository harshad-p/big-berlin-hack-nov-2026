import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

beforeEach(() => {
  // Every test is offline unless it explicitly supplies a deterministic fake.
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Network disabled in unit tests"); }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
