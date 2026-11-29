import { expect, it } from "vitest";
import { assistantStarts, triangleLength, triangleSegment } from "../src/lib/trinity-edges";
it("starts at each assistant and travels continuously around the real perimeter", () => {
  expect(triangleSegment(assistantStarts[0])).toMatch(/^M120.00 27.00/);
  expect(triangleSegment(assistantStarts[1])).toMatch(/^M46.00 163.00/);
  expect(triangleSegment(assistantStarts[2])).toMatch(/^M194.00 163.00/);
  expect(triangleSegment(10)).toBe(triangleSegment(triangleLength + 10));
  expect(triangleSegment(10)).not.toBe(triangleSegment(80));
});
it("includes the corner when a solid line crosses an edge or wraps at the top", () => {
  expect(triangleSegment(assistantStarts[1] - 20)).toContain("L46.00 163.00");
  expect(triangleSegment(triangleLength - 20)).toContain("L120.00 27.00");
  for (let start = 0; start < triangleLength; start += 7) {
    const points = [...triangleSegment(start).matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(p => [Number(p[1]), Number(p[2])]);
    for (const [x, y] of points) {
      const distanceToEdge = Math.min(Math.abs(y - 163), Math.abs(136 * (x - 120) + 74 * (y - 27)) / Math.hypot(136, 74), Math.abs(136 * (x - 120) - 74 * (y - 27)) / Math.hypot(136, 74));
      expect(distanceToEdge).toBeLessThan(0.02);
    }
  }
});
