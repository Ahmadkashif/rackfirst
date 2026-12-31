/** Turns points on a photo into millimetres, with a sheet of paper on the metal as the scale. No framework, runs in the browser. */
import type { Pt } from "./geom.ts";

export const PAPER = { letter: [279.4, 215.9], a4: [297, 210], ledger: [431.8, 279.4], a3: [420, 297] } as const;
export type H = number[]; // 3 x 3, row by row

/** The mapping that takes the four corners `from` to the four corners `to`. */
export function homography(from: Pt[], to: Pt[]): H {
  const a: number[][] = [];
  from.forEach(([x, y], i) => { const [u, v] = to[i]; a.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (Math.abs(a[p][c]) < 1e-12) throw new Error("The four corners of the paper must not lie on one line.");
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = a[r][c] / a[c][c]; for (let k = c; k < 9; k++) a[r][k] -= f * a[c][k]; }
  }
  return [...a.map((r, i) => r[8] / r[i]), 1];
}
export const project = (h: H, [x, y]: Pt): Pt => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };

export interface Grey { data: ArrayLike<number>; width: number; height: number }
const sample = (g: Grey, x: number, y: number) => {
  const i = Math.max(0, Math.min(g.width - 2, Math.floor(x))), j = Math.max(0, Math.min(g.height - 2, Math.floor(y))), a = x - i, b = y - j, k = j * g.width + i;
  return (1 - b) * ((1 - a) * g.data[k] + a * g.data[k + 1]) + b * ((1 - a) * g.data[k + g.width] + a * g.data[k + g.width + 1]);
};

interface Side { x: number; y: number; ux: number; uy: number; seen: Pt[] }
/** For each side: the points in the photo where the brightness changes most, within `reach` pixels of the line. */
function sides(g: Grey, pts: Pt[], reach: number): Side[] {
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const own: Side = { x: p[0], y: p[1], ux, uy, seen: [] }; if (len < 12) return own;
    const m = Math.min(120, Math.max(8, Math.floor(len / 4))), seen: { t: number; d: number }[] = [];
    for (let k = 0; k < m; k++) {
      const t = len * (0.05 + 0.9 * (k + 0.5) / m), x = p[0] + ux * t, y = p[1] + uy * t; let best = 0, at = 0; const v: number[] = [];
      for (let d = -reach - 2; d <= reach + 2; d++) { let s = 0; for (const o of [-1, 0, 1]) s += sample(g, x + nx * d + ux * o, y + ny * d + uy * o); v.push(s / 3); }
      const slope = (z: number) => Math.abs(v[z + 1] - v[z - 1] + (v[z + 2] - v[z - 2]) * 0.5);
      for (let z = 2; z < v.length - 2; z++) { const s = slope(z); if (s > best) { best = s; at = z; } }
      if (best < 14) continue;
      const a = at > 2 ? slope(at - 1) : best, c = at < v.length - 3 ? slope(at + 1) : best, w = a - 2 * best + c;
      seen.push({ t, d: at - reach - 2 + (w < 0 ? 0.5 * (a - c) / w : 0) });
    }
    if (seen.length < m * 0.5) return own;
    // the line that most points agree on; the slack grows with the length, since a lens bends a long edge
    let top: typeof seen = []; const slack = 1.2 + len / 400;
    for (let i1 = 0; i1 < seen.length; i1 += 2) for (let i2 = i1 + Math.max(2, seen.length >> 2); i2 < seen.length; i2 += 2) {
      const a = seen[i1], b = seen[i2], k = (b.d - a.d) / (b.t - a.t); let n = 0; for (const e of seen) if (Math.abs(a.d + k * (e.t - a.t) - e.d) < slack) n++;
      if (n > top.length) top = seen.filter(e => Math.abs(a.d + k * (e.t - a.t) - e.d) < slack);
    }
    return top.length < seen.length * 0.5 ? own : { ...own, seen: top.map(e => [p[0] + ux * e.t + nx * e.d, p[1] + uy * e.t + ny * e.d]) };
  });
}
/** The straight line through points, and how far they stray from it. */
function through(seen: Pt[], ux: number, uy: number): { x: number; y: number; ux: number; uy: number; stray: number } {
  const n = seen.length, x = seen.reduce((s, p) => s + p[0], 0) / n, y = seen.reduce((s, p) => s + p[1], 0) / n; let a = 0, b = 0, c = 0;
  for (const p of seen) { const u = p[0] - x, v = p[1] - y; a += u * u; b += u * v; c += v * v; }
  const t = 0.5 * Math.atan2(2 * b, a - c), s = Math.cos(t) * ux + Math.sin(t) * uy < 0 ? -1 : 1;
  return { x, y, ux: s * Math.cos(t), uy: s * Math.sin(t), stray: Math.max(0, (a + c) / 2 - Math.hypot((a - c) / 2, b)) };
}
/** Takes the bend of the lens out of a point. */
export const unbend = ([x, y]: Pt, bend: number, g: { width: number; height: number }): Pt => { const cx = g.width / 2, cy = g.height / 2, u = (x - cx) / cy, v = (y - cy) / cy, k = 1 + bend * (u * u + v * v); return [cx + (x - cx) * k, cy + (y - cy) * k]; };

/**
 * Pulls hand-placed corners onto the edges in the photo and takes out the bend of the lens. Each side becomes the line
 * through the edge points near it, and corners are where neighbouring lines cross. The bend is the one that makes those
 * edges straightest. A side without a clear edge stays where the person put it. Several outlines share one lens.
 * `flat` are the corners as a lens without bend would show them; `seen` are the same corners on this photo.
 */
export function snap(g: Grey, outlines: Pt[][], reach: number): { flat: Pt[][]; seen: Pt[][]; bend: number } {
  const all = outlines.map(o => sides(g, o, reach)), found = all.flat().filter(s => s.seen.length > 20);
  const cost = (b: number) => found.reduce((t, s) => t + through(s.seen.map(p => unbend(p, b, g)), s.ux, s.uy).stray, 0), noise = Math.max(0.02, found.reduce((t, s) => t + s.seen.length, 0) ? cost(0) / found.reduce((t, s) => t + s.seen.length, 0) : 1);
  let lo = -0.03, hi = 0.03; const f = (b: number) => cost(b) / Math.min(noise, 0.5) + (b / 0.006) ** 2;
  for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618; if (f(a) < f(b)) hi = b; else lo = a; }
  const bend = found.length ? (lo + hi) / 2 : 0;
  const flat = outlines.map((o, k) => {
    const lines = all[k].map((s, i) => { if (s.seen.length) return through(s.seen.map(p => unbend(p, bend, g)), s.ux, s.uy); const a = unbend(o[i], bend, g), b = unbend(o[(i + 1) % o.length], bend, g), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: a[0], y: a[1], ux: (b[0] - a[0]) / l, uy: (b[1] - a[1]) / l, stray: 0 }; });
    return o.map((p0, i) => {
      const p = unbend(p0, bend, g), a = lines[(i + o.length - 1) % o.length], b = lines[i], w = a.ux * b.uy - a.uy * b.ux;
      if (Math.abs(w) < 0.12) return p; // nearly one line: keep the person's point
      const t = ((b.x - a.x) * b.uy - (b.y - a.y) * b.ux) / w, q: Pt = [a.x + a.ux * t, a.y + a.uy * t];
      return Math.hypot(q[0] - p[0], q[1] - p[1]) <= reach * 2 ? q : p;
    });
  });
  return { flat, seen: flat.map(o => o.map(p => { let q = p; for (let i = 0; i < 4; i++) { const r = unbend(q, bend, g); q = [q[0] + p[0] - r[0], q[1] + p[1] - r[1]]; } return q; })), bend };
}

/** The four corners in clockwise order as seen on the photo, however they were tapped. */
export function clockwise(p: Pt[]): Pt[] {
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
  return [...p].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
}
/** Outline in mm, lower left at 0, 0, y up. `taps` are the paper's corners in the photo, in any order. */
export function outline(taps: Pt[], piece: Pt[], size: readonly [number, number]): { points: Pt[]; toMm: (p: Pt) => Pt } {
  const paper = clockwise(taps);
  const side = (i: number) => Math.hypot(paper[i][0] - paper[(i + 1) % 4][0], paper[i][1] - paper[(i + 1) % 4][1]);
  // the long side of the paper may be either side in the photo: at an angle the pixels can mislead, so test both by squareness
  const tries = [[size[0], size[1]], [size[1], size[0]]].map(([w, h]) => { const m = homography(paper, [[0, 0], [w, 0], [w, h], [0, h]]); return { m, odd: skew(m, paper), w }; });
  const longFirst = side(0) + side(2) >= side(1) + side(3), a = longFirst === (size[0] >= size[1]) ? tries[0] : tries[1], b = a === tries[0] ? tries[1] : tries[0];
  const h = b.odd < a.odd * 0.25 ? b.m : a.m;
  const raw = piece.map(p => project(h, p)), x0 = Math.min(...raw.map(p => p[0])), y1 = Math.max(...raw.map(p => p[1]));
  return { points: raw.map(p => [p[0] - x0, y1 - p[1]]), toMm: p => { const q = project(h, p); return [q[0] - x0, y1 - q[1]]; } };
}
/** How far the camera implied by a mapping is from a real one (square pixels). Only a hint, used to pick the paper's long side. */
function skew(h: H, paper: Pt[]): number {
  const cx = paper.reduce((s, p) => s + p[0], 0) / 4, cy = paper.reduce((s, p) => s + p[1], 0) / 4, e = 0.5;
  const p = (x: number, y: number) => project(h, [cx + x, cy + y]);
  const ax = p(e, 0), bx = p(-e, 0), ay = p(0, e), by = p(0, -e), u = Math.hypot(ax[0] - bx[0], ax[1] - bx[1]), v = Math.hypot(ay[0] - by[0], ay[1] - by[1]);
  return Math.abs(Math.log(u / v));
}
