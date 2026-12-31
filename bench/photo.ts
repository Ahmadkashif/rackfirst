/**
 * How far off is a piece measured from a photo? Made-up photos: a random piece, a sheet of paper on it, a camera
 * at a random height and angle, blur, noise, brushed texture, a little lens distortion, and fingers that miss.
 * Usage: node bench/photo.ts [views] [paper] [seed] . These are simulations, not real photos.
 */
import { clockwise, outline, PAPER, snap, type Grey } from "../src/engine/photo.ts";
import { measure } from "../src/engine/camera.ts";
import { rng } from "../src/engine/nest.ts";
import type { Pt } from "../src/engine/geom.ts";

const views = Number(process.argv[2] ?? 200), paper = PAPER[(process.argv[3] ?? "letter") as keyof typeof PAPER], R = rng(Number(process.argv[4] ?? 11));
const span = (a: number, b: number) => a + R() * (b - a), W = 1512, H = 2016;
const inside = (p: Pt, r: Pt[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

export function photo() {
  const w = span(350, 1300), h = span(250, 900), cut = R();
  const piece: Pt[] = cut < 0.35 ? [[0, 0], [w, 0], [w, h], [0, h]] : cut < 0.7 ? [[0, 0], [w, 0], [w, h * 0.5], [w * 0.6, h * 0.5], [w * 0.6, h], [0, h]] : [[0, 0], [w, 0], [w, h * 0.55], [w * 0.65, h], [0, h]];
  const px = w * 0.3, py = h * 0.4;
  const t = span(0, 6.28); const sheet: Pt[] = ([[-paper[0] / 2, -paper[1] / 2], [paper[0] / 2, -paper[1] / 2], [paper[0] / 2, paper[1] / 2], [-paper[0] / 2, paper[1] / 2]] as Pt[]).map(([x, y]) => { return [px + x * Math.cos(t) - y * Math.sin(t), py + x * Math.sin(t) + y * Math.cos(t)]; });
  // a camera over the middle, tilted, that keeps the whole piece in view
  const tilt = span(0, 0.55), turn = span(0, 6.28), roll = span(-0.3, 0.3) + (w > h ? 1.57 : 0), f = span(1400, 1900), cx = w / 2, cy = h / 2;
  const cam = (far: number) => (p: Pt): Pt => {
    let x = p[0] - cx, y = p[1] - cy; [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
    const u = x * Math.cos(turn) + y * Math.sin(turn), v = -x * Math.sin(turn) + y * Math.cos(turn), z = far + u * Math.sin(tilt), q = u * Math.cos(tilt);
    return [W / 2 + f * (q * Math.cos(turn) - v * Math.sin(turn)) / z, H / 2 - f * (q * Math.sin(turn) + v * Math.cos(turn)) / z];
  };
  let far = 600; while (piece.map(cam(far)).some(([x, y]) => x < W * 0.05 || x > W * 0.95 || y < H * 0.05 || y > H * 0.95)) far *= 1.03;
  const lens = span(-0.004, 0.004), bend = ([x, y]: Pt): Pt => { const dx = (x - W / 2) / (H / 2), dy = (y - H / 2) / (H / 2), k = 1 + lens * (dx * dx + dy * dy); return [W / 2 + (x - W / 2) * k, H / 2 + (y - H / 2) * k]; };
  const see = (p: Pt) => bend(cam(far)(p)), P = piece.map(see), S = sheet.map(see), P0 = piece.map(cam(far)), S0 = sheet.map(cam(far));
  const back = (p: Pt): Pt => { let q = p; for (let i = 0; i < 3; i++) { const r = bend(q); q = [q[0] + p[0] - r[0], q[1] + p[1] - r[1]]; } return q; }; // the lens bends the edges too, not only the corners
  const floor = span(40, 110), metal = floor + span(35, 80), white = Math.min(245, metal + span(40, 90)), shade = span(-0.02, 0.02), data = new Float32Array(W * H), tone = Array.from({ length: 512 }, () => span(-6, 6));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = back([x, y]); data[y * W + x] = (inside(q, S0) ? white : inside(q, P0) ? metal + tone[(x + 3 * y) & 511] : floor + tone[(5 * x + y) & 511]) + shade * (x - W / 2); }
  const soft = new Float32Array(W * H); // blur of 3 x 3, then noise
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += data[(y + j) * W + x + i]; soft[y * W + x] = s / 9 + span(-5, 5); }
  return { piece, sheet, P, S, grey: { data: soft, width: W, height: H } as Grey, w, h, lens, P0, S0, see, far, zoom35: f / Math.hypot(W, H) * 43.27 };
}
/** Best fit of one outline on the other without changing its size, then the largest corner error. */
export function worst(a: Pt[], b: Pt[]): number {
  const m = (r: Pt[]): Pt => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], ma = m(a), mb = m(b); let sc = 0, ss = 0;
  a.forEach((p, i) => { const x = p[0] - ma[0], y = p[1] - ma[1], u = b[i][0] - mb[0], v = b[i][1] - mb[1]; sc += x * u + y * v; ss += x * v - y * u; });
  const t = Math.atan2(ss, sc);
  return Math.max(...a.map((p, i) => { const x = p[0] - ma[0], y = p[1] - ma[1]; return Math.hypot(x * Math.cos(t) - y * Math.sin(t) + mb[0] - b[i][0], x * Math.sin(t) + y * Math.cos(t) + mb[1] - b[i][1]); }));
}
if (import.meta.main) {
  const by: Record<string, number[]> = {}, long: number[] = [], add = (k: string, a: () => Pt[], b: Pt[]) => { let e = 9999; try { e = worst(a(), b); } catch { /* counted as the worst */ } (by[k] ??= []).push(e); };
  for (let n = 0; n < views; n++) {
    const v = photo(), miss = (p: Pt): Pt => { const a = span(0, 6.28), d = span(0, 9); return [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d]; }, S = clockwise(v.S.map(miss)), P = v.P.map(miss), T = clockwise(v.S);
    const both = snap(v.grey, [S, P], 14), [s, q] = both.flat, size = { width: W, height: H }, side = (i: number) => { const a = v.piece[i], b = v.piece[(i + 1) % v.piece.length]; return { from: q[i], to: q[(i + 1) % q.length], mm: Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) + span(-1, 1)) }; }, last = v.piece.length - 1;
    add("four corners, exact taps", () => outline(T, v.P, paper).points, v.piece); add("four corners, taps only", () => outline(S, P, paper).points, v.piece); add("four corners, edges found", () => outline(s, q, paper).points, v.piece);
    add("camera, exact taps", () => measure(T, v.P, paper, size).points, v.piece); add("camera, edges found", () => measure(s, q, paper, size).points, v.piece); add("camera, edges, lens known", () => measure(s, q, paper, { ...size, zoom35: v.zoom35 }).points, v.piece);
    add("camera, edges, 1 side by tape", () => measure(s, q, paper, size, [side(0)]).points, v.piece); add("camera, edges, 2 sides by tape", () => measure(s, q, paper, size, [side(0), side(last)]).points, v.piece);
    long.push(Math.hypot(v.w, v.h));
  }
  const at = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))].toFixed(1);
  console.log(`${views} made-up photos, paper ${paper.join(" x ")} mm, pieces ${Math.min(...long).toFixed(0)} to ${Math.max(...long).toFixed(0)} mm across. Largest corner error in mm:`);
  for (const [k, l] of Object.entries(by)) console.log(`${k.padEnd(34)} half under ${at(l, 0.5)}, 9 of 10 under ${at(l, 0.9)}, worst ${at(l, 1)}`);
}
