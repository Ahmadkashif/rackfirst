/** Outlines that keep their arcs. Each point carries the "bulge" of the edge that follows it: 0 is straight, 1 is a half circle to the left. */
import { box, inRing, ringArea, type Pt, type Region, type Ring } from "./geom.ts";

export type Node = [x: number, y: number, bulge: number];
export type Contour = Node[];
export interface Drawing { outer: Contour; holes: Contour[] }

export const FINE = 0.02; // mm: a flattened arc stays this close to the true one

export function flatten(c: Contour, tol = FINE): Ring {
  const out: Ring = [];
  c.forEach(([x, y, b], i) => {
    out.push([x, y]);
    if (!b) return;
    const [u, v] = c[(i + 1) % c.length], len = Math.hypot(u - x, v - y);
    if (len < 1e-9) return;
    const sweep = 4 * Math.atan(b), r = len / 2 / Math.abs(Math.sin(sweep / 2)), m = (1 - b * b) / (4 * b);
    const cx = (x + u) / 2 - m * (v - y), cy = (y + v) / 2 + m * (u - x), a0 = Math.atan2(y - cy, x - cx);
    const n = Math.max(1, Math.ceil(Math.abs(sweep) / (2 * Math.acos(Math.max(0.5, 1 - tol / r)))));
    for (let k = 1; k < n; k++) out.push([cx + r * Math.cos(a0 + sweep * k / n), cy + r * Math.sin(a0 + sweep * k / n)]);
  });
  return out;
}
export const toRegion = (d: Drawing): Region => ({ outer: flatten(d.outer), holes: d.holes.map(h => flatten(h)) });

export function mapContour(c: Contour, f: (p: Pt) => Pt, mirror = false): Contour {
  return c.map(([x, y, b]) => { const p = f([x, y]); return [p[0], p[1], mirror ? -b : b]; });
}
export const mapDrawing = (d: Drawing, f: (p: Pt) => Pt, mirror = false): Drawing => ({ outer: mapContour(d.outer, f, mirror), holes: d.holes.map(h => mapContour(h, f, mirror)) });
export const circle = (x: number, y: number, r: number): Contour => [[x - r, y, 1], [x + r, y, 1]];
export const line = (pts: Pt[]): Contour => pts.map(p => [p[0], p[1], 0]);
/** Length of the cut around a drawing. */
export function cutLength(d: Drawing): number {
  let t = 0;
  for (const c of [d.outer, ...d.holes]) c.forEach(([x, y, b], i) => { const [u, v] = c[(i + 1) % c.length], l = Math.hypot(u - x, v - y), s = 4 * Math.atan(Math.abs(b)); t += b ? l / 2 / Math.sin(s / 2) * s : l; });
  return t;
}
/** Move a drawing so that its lower left corner is at 0, 0. */
export function atZero(d: Drawing): Drawing { const b = box(flatten(d.outer)); return mapDrawing(d, ([x, y]) => [x - b.x0, y - b.y0]); }

/** Sort closed outlines into parts with holes. An outline inside a hole starts a new part. */
export function group(cs: Contour[]): Drawing[] {
  const all = cs.map(c => ({ c, r: flatten(c) })).map(q => ({ ...q, a: Math.abs(ringArea(q.r)) })).filter(q => q.a > 1e-3).sort((p, q) => q.a - p.a);
  const up: number[] = [], depth: number[] = [], out = new Map<number, Drawing>();
  all.forEach((q, i) => {
    up[i] = -1;
    for (let j = i - 1; j >= 0; j--) { // the smallest outline around it
      let votes = 0; const n = Math.min(5, q.r.length);
      for (let k = 0; k < n; k++) { const a = q.r[Math.floor(k * q.r.length / n)], b = q.r[(Math.floor(k * q.r.length / n) + 1) % q.r.length]; if (inRing((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, all[j].r)) votes++; }
      if (votes * 2 > n) { up[i] = j; break; }
    }
    depth[i] = up[i] < 0 ? 0 : depth[up[i]] + 1;
    if (depth[i] % 2 === 0) out.set(i, { outer: q.c, holes: [] }); else out.get(up[i])!.holes.push(q.c);
  });
  return [...out.values()];
}
