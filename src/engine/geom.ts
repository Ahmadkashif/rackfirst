/** Plain polygon geometry in millimetres. A ring is a closed list of points without a repeated last point. */
import ClipperLib from "clipper-lib";

export type Pt = [number, number];
export type Ring = Pt[];
/** An area: one outer edge and any holes in it. */
export interface Region { outer: Ring; holes: Ring[] }
export interface Box { x0: number; y0: number; x1: number; y1: number }

const S = 10000; // Clipper works in whole numbers: 0.0001 mm

export function ringArea(r: Ring): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a / 2;
}
export const regionArea = (g: Region) => Math.abs(ringArea(g.outer)) - g.holes.reduce((s, h) => s + Math.abs(ringArea(h)), 0);

export function box(pts: Ring): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}

export const mapRegion = (g: Region, f: (p: Pt) => Pt): Region => ({ outer: g.outer.map(f), holes: g.holes.map(h => h.map(f)) });

/** Turn by degrees about the origin, mirrored first (left to right) if asked, then move. */
export function mover(deg: number, dx = 0, dy = 0, mirror = false): (p: Pt) => Pt {
  const q = ((deg % 360) + 360) % 360;
  const c = q === 90 || q === 270 ? 0 : q === 180 ? -1 : q === 0 ? 1 : Math.cos(q * Math.PI / 180);
  const s = q === 0 || q === 180 ? 0 : q === 90 ? 1 : q === 270 ? -1 : Math.sin(q * Math.PI / 180);
  const m = mirror ? -1 : 1;
  return ([x, y]) => [c * m * x - s * y + dx, s * m * x + c * y + dy];
}

export function inRing(x: number, y: number, r: Ring): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const yi = r[i][1], yj = r[j][1];
    if (yi > y !== yj > y && x < (r[j][0] - r[i][0]) * (y - yi) / (yj - yi) + r[i][0]) inside = !inside;
  }
  return inside;
}
export const inRegion = (x: number, y: number, g: Region) => inRing(x, y, g.outer) && !g.holes.some(h => inRing(x, y, h));

export function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + t * dx - px, y = ay + t * dy - py;
  return x * x + y * y;
}

const to = (r: Ring) => r.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }));
const from = (p: { X: number; Y: number }[]): Ring => p.map(q => [q.X / S, q.Y / S]);
/** Outer edges turn left and holes turn right, as Clipper wants them. */
const paths = (gs: Region[]) => gs.flatMap(g => [wind(g.outer, 1), ...g.holes.map(h => wind(h, -1))]).map(to);
const wind = (r: Ring, sign: number) => Math.sign(ringArea(r)) === sign ? r : [...r].reverse();

function fromTree(tree: any): Region[] {
  const out: Region[] = [];
  const walk = (n: any) => {
    for (const c of n.Childs()) {
      if (!c.IsHole()) out.push({ outer: from(c.Contour()), holes: c.Childs().map((h: any) => from(h.Contour())) });
      walk(c);
    }
  };
  walk(tree);
  return out.filter(g => g.outer.length > 2);
}

export function combine(op: "union" | "minus" | "both", a: Region[], b: Region[] = []): Region[] {
  const c = new ClipperLib.Clipper(), tree = new ClipperLib.PolyTree();
  const T = ClipperLib.ClipType, N = ClipperLib.PolyFillType.pftNonZero;
  if (a.length) c.AddPaths(paths(a), ClipperLib.PolyType.ptSubject, true);
  if (b.length) c.AddPaths(paths(b), ClipperLib.PolyType.ptClip, true);
  c.Execute(op === "union" ? T.ctUnion : op === "minus" ? T.ctDifference : T.ctIntersection, tree, N, N);
  return fromTree(tree);
}

/** Grow (or shrink, if negative) an area by d. Corners are rounded, or pointed: never less than d either way. */
export function offset(gs: Region[], d: number, corners: "round" | "pointed" = "round"): Region[] {
  if (Math.abs(d) < 1e-9) return combine("union", gs);
  const o = new ClipperLib.ClipperOffset(2.5, 0.02 * S), tree = new ClipperLib.PolyTree();
  o.AddPaths(paths(combine("union", gs)), corners === "round" ? ClipperLib.JoinType.jtRound : ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  o.Execute(tree, d * S);
  return fromTree(tree);
}

/** Drop points that lie within `tol` of a straight line, for drawing and storing. */
export function tidy(r: Ring, tol = 0.001): Ring {
  const out = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > tol; });
  for (let i = 0; i < out.length && out.length > 3;) {
    const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length], p = out[i];
    if (segDist2(p[0], p[1], a[0], a[1], b[0], b[1]) < tol * tol) out.splice(i, 1); else i++;
  }
  return out;
}

/**
 * A ring with fewer points that still covers the old one (`grow`), or still lies inside it.
 * No spot moves by more than `tol`.
 */
export function simpler(r: Ring, tol: number, grow: boolean): Ring {
  let p = tidy(wind(r, 1), 1e-4);
  const cross = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const moved = new Map<Pt, number>();
  for (let go = true; go && p.length > 4;) {
    go = false;
    let best = Infinity, at = -1, put: Pt | null = null;
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
      const turn = cross(a, b, c), size = Math.abs(turn);
      const used = moved.get(b) ?? 0;
      if (grow ? turn <= 0 : turn >= 0) { // cutting this corner is on the safe side
        const h = Math.sqrt(segDist2(b[0], b[1], a[0], a[1], c[0], c[1])) + used;
        if (h < tol && size < best) { best = size; at = i; put = null; }
      }
      const t2 = cross(b, c, d);
      if (grow ? turn > 0 && t2 > 0 : turn < 0 && t2 < 0) { // replace the short edge b-c by the meeting point of its neighbours
        const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - d[0], vy = c[1] - d[1], den = ux * vy - uy * vx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((c[0] - b[0]) * vy - (c[1] - b[1]) * vx) / den, w = ((c[0] - b[0]) * uy - (c[1] - b[1]) * ux) / den;
        if (t <= 0 || w <= 0) continue;
        const q: Pt = [b[0] + ux * t, b[1] + uy * t];
        const h = Math.sqrt(segDist2(q[0], q[1], b[0], b[1], c[0], c[1])) + Math.max(used, moved.get(c) ?? 0);
        const area = Math.abs(cross(b, q, c));
        if (h < tol && area < best) { best = area; at = i; put = q; }
      }
    }
    if (at < 0) break;
    go = true;
    const n2 = p.length, b = p[at], c = p[(at + 1) % n2];
    if (put) {
      moved.set(put, Math.sqrt(segDist2(put[0], put[1], b[0], b[1], c[0], c[1])) + Math.max(moved.get(b) ?? 0, moved.get(c) ?? 0));
      p[at] = put; p.splice((at + 1) % n2, 1);
    } else {
      const a = p[(at + n2 - 1) % n2], h = Math.sqrt(segDist2(b[0], b[1], a[0], a[1], c[0], c[1])) + (moved.get(b) ?? 0);
      moved.set(a, Math.max(moved.get(a) ?? 0, h)); moved.set(c, Math.max(moved.get(c) ?? 0, h));
      p.splice(at, 1);
    }
  }
  return p;
}

/** Circles inside the area, largest first: a cheap stand-in for its body. */
export function circles(g: Region, most = 12, cover = 0.88): [number, number, number][] {
  const rings = [g.outer, ...g.holes], b = box(g.outer), total = regionArea(g), out: [number, number, number][] = [];
  const dist = (x: number, y: number) => {
    let d = Infinity;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) d = Math.min(d, segDist2(x, y, r[j][0], r[j][1], r[i][0], r[i][1]));
    let v = inRegion(x, y, g) ? Math.sqrt(d) : -Math.sqrt(d);
    for (const c of out) v = Math.min(v, Math.hypot(x - c[0], y - c[1]) - c[2]);
    return v;
  };
  let covered = 0;
  const w = b.x1 - b.x0, h = b.y1 - b.y0, cell0 = Math.max(Math.min(w, h) / 2, Math.max(w, h) / 24);
  while (out.length < most && covered < cover * total) {
    let best: [number, number, number] = [0, 0, 0], open: [number, number, number, number][] = [];
    const add = (x: number, y: number, half: number) => { const d = dist(x, y); if (d > best[2]) best = [x, y, d]; if (d + half * Math.SQRT2 > best[2] * 1.02) open.push([x, y, half, d + half * Math.SQRT2]); };
    for (let x = b.x0 + cell0 / 2; x < b.x1 + cell0 / 2; x += cell0) for (let y = b.y0 + cell0 / 2; y < b.y1 + cell0 / 2; y += cell0) add(x, y, cell0 / 2);
    for (let k = 0; open.length && k < 900; k++) {
      let m = 0;
      for (let i = 1; i < open.length; i++) if (open[i][3] > open[m][3]) m = i;
      const [x, y, half, top] = open[m]; open[m] = open[open.length - 1]; open.pop();
      if (top <= best[2] * 1.02) break;
      const q = half / 2;
      add(x - q, y - q, q); add(x + q, y - q, q); add(x - q, y + q, q); add(x + q, y + q, q);
    }
    if (best[2] <= 0 || out.length && best[2] < out[0][2] * 0.08) break;
    out.push(best); covered += Math.PI * best[2] ** 2;
  }
  return out;
}

export const rect = (w: number, h: number): Region => ({ outer: [[0, 0], [w, 0], [w, h], [0, h]], holes: [] });
