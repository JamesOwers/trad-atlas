export interface XY {
  x: number;
  y: number;
}
type Segment = { a: string; b: string };
// Local search by pair exchange. Reuse the existing positions so the layout
// keeps its footprint, and never move the starting point. Count only proper
// intersections of independent segments (no shared endpoints or tangencies).
export function crossingPairs(points: Map<string, XY>, edges: Segment[]) {
  const pairs = [];
  const side = (p: XY, q: XY, r: XY) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i],
      a = points.get(e.a)!,
      b = points.get(e.b)!;
    for (let j = 0; j < i; j++) {
      const f = edges[j],
        c = points.get(f.a)!,
        d = points.get(f.b)!;
      if (a === c || a === d || b === c || b === d) continue;
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) pairs.push([e, f]);
    }
  }
  return pairs;
}
export function improveLayout(
  original: Map<string, XY>,
  edges: Segment[],
  root: string,
  boxes: Map<string, DOMRect>,
) {
  const points = new Map(original);
  function overlap() {
    const rects = [];
    let area = 0;
    for (const [id, p] of points) {
      const b = boxes.get(id)!,
        l = p.x + b.x,
        t = p.y + b.y,
        r = l + b.width,
        h = t + b.height;
      for (const other of rects) {
        const w = Math.min(r, other.r) - Math.max(l, other.l);
        if (w > 0) area += w * Math.max(0, Math.min(h, other.h) - Math.max(t, other.t));
      }
      rects.push({ l, t, r, h });
    }
    return area;
  }
  function swap(a: string, b: string) {
    const pos = points.get(a)!;
    points.set(a, points.get(b)!);
    points.set(b, pos);
  }
  let pairs = crossingPairs(points, edges);
  const before = pairs.length;
  let area = overlap();
  // Bound quadratic scans for large user-grown networks on phones.
  let budget = Math.min(400, Math.ceil(2500000 / Math.max(1, edges.length ** 2 + points.size ** 2)));
  search: while (pairs.length && budget > 0) {
    for (const [e, f] of pairs) {
      const ends = [e.a, e.b, f.a, f.b];
      for (const b of new Set([...ends, ...points.keys()]))
        for (const a of ends) {
          if (a === root || b === root || a === b) continue;
          if (--budget < 0) break search;
          swap(a, b);
          const candidate = crossingPairs(points, edges);
          if (candidate.length < pairs.length) {
            const size = overlap();
            if (size <= area) {
              area = size;
              pairs = candidate;
              continue search;
            }
          }
          swap(a, b);
        }
    }
    break;
  }
  return { points, before, after: pairs.length };
}
