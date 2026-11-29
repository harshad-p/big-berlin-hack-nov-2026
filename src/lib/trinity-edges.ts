// Physical SVG coordinates, without normalized pathLength/dash animations.
const vertices = [[120, 27], [46, 163], [194, 163], [120, 27]] as const;
const lengths = vertices.slice(0, -1).map((p, i) => Math.hypot(vertices[i + 1][0] - p[0], vertices[i + 1][1] - p[1]));
export const triangleLength = lengths.reduce((a, b) => a + b, 0);
export const assistantStarts = [0, lengths[0], lengths[0] + lengths[1]];
function point(distance: number) {
  let remaining = ((distance % triangleLength) + triangleLength) % triangleLength;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = remaining / lengths[i];
      return [vertices[i][0] + (vertices[i + 1][0] - vertices[i][0]) * t, vertices[i][1] + (vertices[i + 1][1] - vertices[i][1]) * t];
    }
    remaining -= lengths[i];
  }
  return [120, 27];
}
export function triangleSegment(start: number, length = 96): string {
  const from = ((start % triangleLength) + triangleLength) % triangleLength;
  const points = [point(from)];
  const corners = assistantStarts;
  for (const lap of [0, triangleLength]) for (const corner of corners) {
    const at = corner + lap;
    if (at > from && at < from + length) points.push(point(at));
  }
  points.push(point(from + length));
  return points.map((p, i) => `${i ? "L" : "M"}${p.map(n => n.toFixed(2)).join(" ")}`).join(" ");
}
