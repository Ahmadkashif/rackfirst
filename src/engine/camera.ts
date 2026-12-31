/**
 * A steadier way from photo to millimetres. Four paper corners alone leave the far end of a big piece to small errors.
 * A phone camera has square pixels and its centre in the middle of the photo, so the photo can only have been taken
 * from a real place. This finds the place, and the zoom, that explain the paper best, and any side checked with a tape.
 */
import type { Pt } from "./geom.ts";
import { clockwise, homography, project } from "./photo.ts";

export interface Tape { from: Pt; to: Pt; mm: number }
type V = number[]; // turn (3), place (3), log of zoom

function see(v: V, x: number, y: number): Pt {
  const t = Math.hypot(v[0], v[1], v[2]), c = Math.cos(t), s = t < 1e-9 ? 1 : Math.sin(t) / t, k = t < 1e-9 ? 0.5 : (1 - c) / (t * t), d = k * (v[0] * x + v[1] * y), f = Math.exp(v[6]);
  const X = x * c - v[2] * y * s + v[0] * d + v[3], Y = y * c + v[2] * x * s + v[1] * d + v[4], Z = (v[0] * y - v[1] * x) * s + v[2] * d + v[5];
  return [f * X / Z, f * Y / Z];
}
function solve(a: number[][], b: number[]): number[] | null {
  const n = b.length, m = a.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r; if (Math.abs(m[p][c]) < 1e-14) return null; [m[c], m[p]] = [m[p], m[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]; } }
  return m.map((r, i) => r[n] / r[i]);
}
/** Least squares with damping. */
function fit(v0: V, f: (v: V) => number[]): { v: V; e: number } {
  let v = v0, r = f(v), e = r.reduce((s, q) => s + q * q, 0), damp = 1e-3; const step = [1e-6, 1e-6, 1e-6, 1e-3, 1e-3, 1e-3, 1e-6];
  for (let t = 0; t < 80; t++) {
    const J = v.map((_, i) => { const w = [...v]; w[i] += step[i]; return f(w).map((q, k) => (q - r[k]) / step[i]); });
    const A = J.map((a, i) => J.map((b, j) => a.reduce((s, q, k) => s + q * b[k], 0) * (i === j ? 1 + damp : 1))), g = J.map(a => -a.reduce((s, q, k) => s + q * r[k], 0)), d = solve(A, g);
    if (!d) { damp *= 10; if (damp > 1e9) break; continue; }
    const w = v.map((q, i) => q + d[i]), q = f(w), n = q.reduce((s, u) => s + u * u, 0);
    if (n < e) { const gain = e - n; v = w; r = q; e = n; damp = Math.max(1e-9, damp / 5); if (gain < 1e-10 * (1 + e)) break; } else { damp *= 5; if (damp > 1e12) break; }
  }
  return { v, e };
}

export interface Measured { points: Pt[]; toMm: (p: Pt) => Pt; /** pixels: how badly the paper's corners fit a real camera */ off: number }
/**
 * `photo` is the size of the whole, uncropped picture. `zoom35` is the lens as a 35 mm figure from the photo's own data, if known.
 * Points come back in mm, lower left at 0, 0, y up.
 */
export function measure(taps: Pt[], piece: Pt[], size: readonly [number, number], photo: { width: number; height: number; zoom35?: number }, tapes: Tape[] = []): Measured {
  const paper = clockwise(taps), cx = photo.width / 2, cy = photo.height / 2, mid = (p: Pt): Pt => [p[0] - cx, p[1] - cy], seen = paper.map(mid), diag = Math.hypot(photo.width, photo.height);
  const f0 = (photo.zoom35 ?? 26) / 43.27 * diag, loose = photo.zoom35 ? 0.03 : 0.15; let best: { v: V; e: number; w: number; h: number } | null = null;
  for (const [w, h] of [[size[0], size[1]], [size[1], size[0]]]) {
    const flatPaper: Pt[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    // start: the camera straight above or leaning any of 8 ways, turned as the paper is
    const a = Math.atan2(seen[1][1] - seen[0][1], seen[1][0] - seen[0][0]), px = Math.hypot(seen[1][0] - seen[0][0], seen[1][1] - seen[0][1]) + Math.hypot(seen[3][0] - seen[2][0], seen[3][1] - seen[2][1]);
    const far = f0 * 2 * w / px, m: Pt = [seen.reduce((s, p) => s + p[0], 0) / 4, seen.reduce((s, p) => s + p[1], 0) / 4];
    const f = (v: V) => {
      const r = flatPaper.flatMap((p, i) => { const q = see(v, p[0], p[1]); return [(q[0] - seen[i][0]) / 0.7, (q[1] - seen[i][1]) / 0.7]; }); r.push((v[6] - Math.log(f0)) / loose);
      if (tapes.length) { const back = homography(...(() => { const q: Pt[] = [[-300, -300], [300, -300], [300, 300], [-300, 300]]; return [q.map(p => see(v, p[0], p[1])), q] as [Pt[], Pt[]]; })()); for (const t of tapes) { const A = project(back, mid(t.from)), B = project(back, mid(t.to)); r.push((Math.hypot(A[0] - B[0], A[1] - B[1]) - t.mm) / 1.5); } }
      return r;
    };
    for (let k = 0; k < 9; k++) {
      const lean = k ? 0.35 : 0, b = k * Math.PI / 4, tilt = [Math.cos(b) * lean, Math.sin(b) * lean];
      try { const s = fit([tilt[0], tilt[1], a, m[0] * far / f0, m[1] * far / f0, far, Math.log(f0)], f); if (s.v[5] > 0 && (!best || s.e < best.e)) best = { ...s, w, h }; } catch { /* this start leads nowhere */ }
    }
  }
  if (!best) throw new Error("The paper's corners don't form a sheet of paper. Check the four yellow points.");
  const q: Pt[] = [[-best.w, -best.h], [best.w, -best.h], [best.w, best.h], [-best.w, best.h]], v = best.v, back = homography(q.map(p => see(v, p[0], p[1])), q);
  const off = Math.sqrt([[-1, -1], [1, -1], [1, 1], [-1, 1]].reduce((s, [i, j], k) => { const p = see(v, i * best!.w / 2, j * best!.h / 2); return s + (p[0] - seen[k][0]) ** 2 + (p[1] - seen[k][1]) ** 2; }, 0) / 4);
  const raw = piece.map(p => project(back, mid(p))), x0 = Math.min(...raw.map(p => p[0])), y1 = Math.max(...raw.map(p => p[1]));
  return { points: raw.map(p => [p[0] - x0, y1 - p[1]]), toMm: p => { const r = project(back, mid(p)); return [r[0] - x0, y1 - r[1]]; }, off };
}
