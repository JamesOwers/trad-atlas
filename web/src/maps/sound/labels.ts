// Try the familiar positions first. In a dense cluster, search the gaps
// between dots for the closest free label edge to the selected point.
export function labelPosition(
  x: number,
  y: number,
  half: number,
  gap: number,
  reach: number,
  bounds: number[],
  boxes: number[][],
) {
  const [left, top, right, bottom] = bounds;
  const min = left + half + 4,
    max = right - half - 4;
  if (min > max) return;
  const clamp = (u: number) => Math.max(min, Math.min(max, u));
  const overlaps = (u: number, v: number) =>
    boxes.some(([a, c, e, f]) => u + half + 2 > a && u - half - 2 < e && v + 10 > c && v - 10 < f);
  for (const [dx, dy] of [
    [0, gap + 8],
    [0, -gap - 8],
    [gap + half, 0],
    [-gap - half, 0],
    [half * 0.7, gap + 8],
    [-half * 0.7, -gap - 8],
    [-half * 0.7, gap + 8],
    [half * 0.7, -gap - 8],
  ]) {
    const u = clamp(x + dx),
      v = y + dy;
    if (v >= top + 10 && v <= bottom - 10 && !overlaps(u, v)) return { u, v, leader: false };
  }
  if (!reach) return;
  let best;
  // On each row a nearest free interval starts at the preferred centre
  // or against an obstacle. Stop distant labels competing with neighbours.
  for (let v = Math.max(top + 10, y - reach); v <= Math.min(bottom - 10, y + reach); v += 2) {
    const centres = [clamp(x)];
    for (const [a, c, e, f] of boxes) {
      if (v + 10 > c && v - 10 < f) centres.push(a - half - 3, e + half + 3);
    }
    for (const u of centres) {
      if (u < min || u > max) continue;
      const distance = Math.hypot(Math.max(0, Math.abs(x - u) - half), v - y);
      if (distance >= reach || overlaps(u, v)) continue;
      best = { u, v, leader: true };
      reach = distance;
    }
  }
  return best;
}
