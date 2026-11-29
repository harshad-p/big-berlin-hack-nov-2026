import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

beforeEach(() => {
  if (typeof window !== "undefined") vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  })));
  // Every test is offline unless it explicitly supplies a deterministic fake.
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Network disabled in unit tests"); }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
