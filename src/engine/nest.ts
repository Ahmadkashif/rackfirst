/**
 * The packing search. Works on "keep-clear" shapes: parts already grown by half the gap, areas already
 * shrunk by the edge margin, so that shapes which merely touch are a legal layout.
 *
 * The method follows the idea of guided local search with overlaps (Gardeyn, Vanden Berghe and Wauters, 2025,
 * "An open-source heuristic to reboot 2D nesting research"): let parts overlap, then move the overlapping ones
 * where they hurt least, raising the price of overlaps that stay. Written from the paper's description.
 */
import { box, circles, mapRegion, mover, offset, regionArea, type Box, type Region } from "./geom.ts";

export interface Turn { deg: number; mirror: boolean }
/** One kind of part in one position, ready for fast tests. */
export interface Shape { turn: Turn; box: Box; edges: Float64Array; poles: Float64Array; n: number; k: number; body: Region; ox: number; oy: number }
export interface Kind { key: string; turns: Shape[]; area: number; weight: number; reach: number }
/** An area to fill: a sheet or a leftover piece. */
export interface Area { region: Region; box: Box; edges: Float64Array; n: number; plain: boolean; area: number }
export interface Placed { kind: Kind; turn: number; x: number; y: number }

/**
 * Edges that lie exactly on top of each other hide an overlap from a crossing test. So shapes are made
 * EASE mm smaller on every side, and compared a hair off their place: a touch still passes, a hidden overlap doesn't.
 */
export const EASE = 0.006;
const HAIR_X = 0.0013, HAIR_Y = 0.0008;

export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function edgesOf(g: Region): Float64Array {
  const rings = [g.outer, ...g.holes], e = new Float64Array(rings.reduce((s, r) => s + r.length, 0) * 4);
  let k = 0;
  for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; e[k++] = a[0]; e[k++] = a[1]; e[k++] = b[0]; e[k++] = b[1]; }
  return e;
}

export function makeKind(key: string, full: Region, turns: Turn[]): Kind {
  const eased = offset([full], -EASE, "pointed"), body = eased.length === 1 ? eased[0] : full;
  const base = circles(body), area = regionArea(body), b0 = box(body.outer), seen = new Set<string>(), list: Shape[] = [];
  for (const turn of turns) {
    const f0 = mover(turn.deg, 0, 0, turn.mirror), r0 = mapRegion(body, f0), c = box(r0.outer);
    const f = mover(turn.deg, -c.x0, -c.y0, turn.mirror), r = mapRegion(body, f);
    // two positions that look the same (a square turned by 90 degrees) need only one try
    const sig = [r.outer, ...r.holes].map(g => g.map(p => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`).sort().join(" ")).join("|");
    if (seen.has(sig)) continue;
    seen.add(sig);
    const poles = new Float64Array(base.length * 3);
    base.forEach(([x, y, q], i) => { const p = f([x, y]); poles[i * 3] = p[0]; poles[i * 3 + 1] = p[1]; poles[i * 3 + 2] = q; });
    const edges = edgesOf(r);
    list.push({ turn, box: box(r.outer), edges, poles, n: edges.length / 4, k: base.length, body: r, ox: -c.x0, oy: -c.y0 });
  }
  return { key, turns: list, area, weight: Math.sqrt(Math.sqrt(area)), reach: Math.hypot(b0.x1 - b0.x0, b0.y1 - b0.y0) };
}

export function makeArea(region: Region): Area {
  const b = box(region.outer), area = regionArea(region), plain = Math.abs(area - (b.x1 - b.x0) * (b.y1 - b.y0)) < 1e-6 * area;
  const eased = plain ? [] : offset([region], EASE / 2, "pointed"); // a part that touches the edge is still inside
  const r = eased.length === 1 ? eased[0] : region, edges = edgesOf(r);
  return { region: r, box: b, edges, n: edges.length / 4, area, plain };
}

const listA = new Float64Array(16384), listB = new Float64Array(16384);
function gather(e: Float64Array, n: number, dx: number, dy: number, x0: number, y0: number, x1: number, y1: number, out: Float64Array): number {
  let k = 0;
  for (let i = 0; i < n * 4; i += 4) {
    const ax = e[i] + dx, ay = e[i + 1] + dy, bx = e[i + 2] + dx, by = e[i + 3] + dy;
    if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) continue;
    out[k] = ax; out[k + 1] = ay; out[k + 2] = bx; out[k + 3] = by; k += 4;
  }
  return k;
}
/** Do any two edges truly cross? Touching doesn't count. */
function cross(a: Float64Array, na: number, b: Float64Array, nb: number): boolean {
  for (let i = 0; i < na; i += 4) {
    const ax = a[i], ay = a[i + 1], bx = a[i + 2], by = a[i + 3], ux = bx - ax, uy = by - ay;
    const lx = ax < bx ? ax : bx, hx = ax < bx ? bx : ax, ly = ay < by ? ay : by, hy = ay < by ? by : ay;
    for (let j = 0; j < nb; j += 4) {
      const cx = b[j], cy = b[j + 1], ex = b[j + 2], ey = b[j + 3];
      if ((cx < lx && ex < lx) || (cx > hx && ex > hx) || (cy < ly && ey < ly) || (cy > hy && ey > hy)) continue;
      const s1 = ux * (cy - ay) - uy * (cx - ax), s2 = ux * (ey - ay) - uy * (ex - ax);
      if ((s1 >= 0 && s2 >= 0) || (s1 <= 0 && s2 <= 0)) continue;
      const vx = ex - cx, vy = ey - cy, s3 = vx * (ay - cy) - vy * (ax - cx), s4 = vx * (by - cy) - vy * (bx - cx);
      if ((s3 >= 0 && s4 >= 0) || (s3 <= 0 && s4 <= 0)) continue;
      return true;
    }
  }
  return false;
}
function within(px: number, py: number, e: Float64Array, n: number): boolean {
  let c = false;
  for (let i = 0; i < n * 4; i += 4) {
    const ay = e[i + 1], by = e[i + 3];
    if (ay > py !== by > py && px < (e[i + 2] - e[i]) * (py - ay) / (by - ay) + e[i]) c = !c;
  }
  return c;
}

export function clash(a: Shape, ax: number, ay: number, b: Shape, bx: number, by: number): boolean {
  const x0 = Math.max(a.box.x0 + ax, b.box.x0 + bx), x1 = Math.min(a.box.x1 + ax, b.box.x1 + bx);
  if (x0 >= x1) return false;
  const y0 = Math.max(a.box.y0 + ay, b.box.y0 + by), y1 = Math.min(a.box.y1 + ay, b.box.y1 + by);
  if (y0 >= y1) return false;
  const dx = bx - ax, dy = by - ay, p = a.poles, q = b.poles, ka = Math.min(a.k, 4) * 3, kb = Math.min(b.k, 4) * 3;
  for (let i = 0; i < ka; i += 3) for (let j = 0; j < kb; j += 3) {
    const ux = q[j] + dx - p[i], uy = q[j + 1] + dy - p[i + 1], r = p[i + 2] + q[j + 2];
    if (ux * ux + uy * uy < r * r * 0.9999) return true;
  }
  // one window for both, wide enough for the hair: an edge that starts just past the old window can still cross
  const wx = x1 + 2 * HAIR_X, wy = y1 + 2 * HAIR_Y, na = gather(a.edges, a.n, ax, ay, x0, y0, wx, wy, listA), nb = gather(b.edges, b.n, bx + HAIR_X, by + HAIR_Y, x0, y0, wx, wy, listB);
  if (na && nb && cross(listA, na, listB, nb)) return true;
  return within(q[0] + dx, q[1] + dy, a.edges, a.n) || within(p[0] - dx, p[1] - dy, b.edges, b.n);
}

/** Does the shape stick out of the area, or lie on a hole in it? */
export function sticksOut(s: Shape, x: number, y: number, a: Area): boolean {
  const e = 1e-7;
  if (s.box.x0 + x < a.box.x0 - e || s.box.y0 + y < a.box.y0 - e || s.box.x1 + x > a.box.x1 + e || s.box.y1 + y > a.box.y1 + e) return true;
  if (a.plain) return false;
  if (!within(s.poles[0] + x, s.poles[1] + y, a.edges, a.n)) return true;
  const x0 = s.box.x0 + x, y0 = s.box.y0 + y, x1 = s.box.x1 + x, y1 = s.box.y1 + y;
  const nb = gather(a.edges, a.n, HAIR_X, HAIR_Y, x0, y0, x1 + 2 * HAIR_X, y1 + 2 * HAIR_Y, listB);
  if (!nb) return false;
  const na = gather(s.edges, s.n, x, y, x0, y0, x1, y1, listA);
  if (cross(listA, na, listB, nb)) return true;
  for (const h of a.region.holes) if (within(h[0][0] - x, h[0][1] - y, s.edges, s.n)) return true;
  return false;
}

/** How badly two clashing shapes overlap: a smooth stand-in, made of their inner circles. */
function overlap(a: Shape, ax: number, ay: number, b: Shape, bx: number, by: number, wa: Kind, wb: Kind): number {
  const eps = Math.max(wa.reach, wb.reach) * 0.01, p = a.poles, q = b.poles, dx = bx - ax, dy = by - ay;
  let t = 0;
  for (let i = 0; i < a.k * 3; i += 3) {
    const px = p[i] - dx, py = p[i + 1] - dy, pr = p[i + 2];
    for (let j = 0; j < b.k * 3; j += 3) {
      const ux = q[j] - px, uy = q[j + 1] - py, qr = q[j + 2], d = pr + qr - Math.sqrt(ux * ux + uy * uy);
      t += (d >= eps ? d : eps * eps / (2 * eps - d)) * (pr < qr ? pr : qr);
    }
  }
  return Math.sqrt(t * Math.PI + eps * eps) * wa.weight * wb.weight;
}
/** How badly a shape sticks out of an area that isn't a plain rectangle. */
function beyond(s: Shape, x: number, y: number, a: Area, w: Kind): number {
  const eps = w.reach * 0.01, e = a.edges, p = s.poles;
  let t = 0;
  for (let i = 0; i < s.k * 3; i += 3) {
    const px = p[i] + x, py = p[i + 1] + y, r = p[i + 2];
    let m = Infinity;
    for (let j = 0; j < a.n * 4; j += 4) {
      const ux = e[j + 2] - e[j], uy = e[j + 3] - e[j + 1], l = ux * ux + uy * uy;
      let k = l ? ((px - e[j]) * ux + (py - e[j + 1]) * uy) / l : 0; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const vx = e[j] + k * ux - px, vy = e[j + 1] + k * uy - py, d = vx * vx + vy * vy;
      if (d < m) m = d;
    }
    const d = within(px, py, e, a.n) ? r - Math.sqrt(m) : r + Math.sqrt(m);
    t += (d >= eps ? d : eps * eps / (2 * eps - d)) * r;
  }
  return 2 * Math.sqrt(t * Math.PI + eps * eps) * w.weight * w.weight;
}

export interface Clock { over(): boolean }
export const clock = (ms: number, stop?: () => boolean): Clock => { const end = performance.now() + ms; return { over: () => performance.now() > end || !!stop?.() }; };

/** The parts on one area, with the running price of every overlap. */
export class Board {
  area: Area; items: Placed[]; rand: () => number;
  loss!: Float64Array; price!: Float64Array; out!: Float64Array; outPrice!: Float64Array;
  constructor(area: Area, items: Placed[], rand: () => number) { this.area = area; this.items = items; this.rand = rand; }

  copy(): Placed[] { return this.items.map(i => ({ ...i })); }
  shape(i: number): Shape { const p = this.items[i]; return p.kind.turns[p.turn]; }

  /** Best spot for a part that clashes with nothing: as far to the lower left as can be found. */
  drop(kind: Kind, tries: number, skew = 10): Placed | null {
    const b = this.area.box; let best: Placed | null = null, bestCost = Infinity;
    const cost = (s: Shape, x: number, y: number) => {
      const c = (s.box.x1 + x - b.x0) * skew + (s.box.y1 + y - b.y0);
      if (c >= bestCost || sticksOut(s, x, y, this.area)) return Infinity;
      for (const p of this.items) if (clash(s, x, y, p.kind.turns[p.turn], p.x, p.y)) return Infinity;
      return c;
    };
    const room = kind.turns.map((s, i) => ({ i, w: b.x1 - b.x0 - s.box.x1, h: b.y1 - b.y0 - s.box.y1 })).filter(r => r.w > -1e-9 && r.h > -1e-9);
    if (!room.length) return null;
    const tryAt = (turn: number, x: number, y: number) => {
      const c = cost(kind.turns[turn], x, y);
      if (c < bestCost) { bestCost = c; best = { kind, turn, x, y }; return true; }
      return false;
    };
    for (const r of room) { tryAt(r.i, b.x0, b.y0); tryAt(r.i, b.x0, b.y0 + r.h); }
    for (let t = 0; t < tries; t++) {
      const r = room[(this.rand() * room.length) | 0];
      // look left of the best spot so far
      const top = best ? Math.min(r.w, bestCost / skew - kind.turns[r.i].box.x1) : r.w;
      if (top >= 0) tryAt(r.i, b.x0 + this.rand() * top, b.y0 + this.rand() * Math.max(0, r.h));
    }
    // slide it further left and down
    const found = best as Placed | null;
    if (!found) return null;
    let step = kind.reach / 4;
    while (step > 0.01) {
      const p: Placed = best!; let ok = false;
      for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [-1, 1], [-0.3, 1], [-0.3, -1]]) {
        const s = kind.turns[p.turn], x = Math.max(b.x0, Math.min(b.x1 - s.box.x1, p.x + dx * step)), y = Math.max(b.y0, Math.min(b.y1 - s.box.y1, p.y + dy * step));
        if (tryAt(p.turn, x, y)) { ok = true; break; }
      }
      if (!ok) step /= 2;
    }
    return best;
  }

  private measure(): number {
    const n = this.items.length; let sum = 0;
    this.loss = new Float64Array(n * n); this.out = new Float64Array(n);
    for (let i = 0; i < n; i++) sum += this.measureOne(i, i);
    return sum;
  }
  private measureOne(i: number, upTo: number): number {
    const n = this.items.length, a = this.items[i], s = this.shape(i); let sum = 0;
    for (let j = 0; j < upTo; j++) {
      if (j === i) continue;
      const b = this.items[j], t = b.kind.turns[b.turn];
      const v = clash(s, a.x, a.y, t, b.x, b.y) ? overlap(s, a.x, a.y, t, b.x, b.y, a.kind, b.kind) : 0;
      this.loss[i * n + j] = this.loss[j * n + i] = v; sum += v;
    }
    this.out[i] = sticksOut(s, a.x, a.y, this.area) ? beyond(s, a.x, a.y, this.area, a.kind) : 0;
    return sum + this.out[i];
  }
  private total(): number {
    const n = this.items.length; let t = 0;
    for (let i = 0; i < n; i++) { t += this.out[i]; for (let j = 0; j < i; j++) t += this.loss[i * n + j]; }
    return t;
  }

  /** What it would cost, at today's prices, to have part i there. Stops early once above `most`. */
  private costAt(i: number, s: Shape, x: number, y: number, most: number): number {
    const n = this.items.length, k = this.items[i].kind; let c = 0;
    if (sticksOut(s, x, y, this.area)) { c = this.outPrice[i] * beyond(s, x, y, this.area, k); if (c >= most) return Infinity; }
    const x0 = s.box.x0 + x, x1 = s.box.x1 + x, y0 = s.box.y0 + y, y1 = s.box.y1 + y;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const b = this.items[j], t = b.kind.turns[b.turn];
      if (t.box.x1 + b.x <= x0 || t.box.x0 + b.x >= x1 || t.box.y1 + b.y <= y0 || t.box.y0 + b.y >= y1) continue;
      if (clash(s, x, y, t, b.x, b.y)) { c += this.price[i * n + j] * overlap(s, x, y, t, b.x, b.y, k, b.kind); if (c >= most) return Infinity; }
    }
    return c;
  }

  private relocate(i: number): void {
    const p = this.items[i], k = p.kind, b = this.area.box, R = this.rand;
    const now = this.costAt(i, k.turns[p.turn], p.x, p.y, Infinity);
    const top: { c: number; t: number; x: number; y: number }[] = [{ c: now, t: p.turn, x: p.x, y: p.y }];
    const clampX = (s: Shape, x: number) => Math.max(b.x0, Math.min(b.x1 - s.box.x1, x)), clampY = (s: Shape, y: number) => Math.max(b.y0, Math.min(b.y1 - s.box.y1, y));
    const look = (t: number, x: number, y: number) => {
      const c = this.costAt(i, k.turns[t], x, y, top.length < 3 ? Infinity : top[top.length - 1].c);
      if (c === Infinity) return;
      const near = top.findIndex(q => q.t === t && Math.abs(q.x - x) + Math.abs(q.y - y) < k.reach * 0.02);
      if (near >= 0) { if (c < top[near].c) top[near] = { c, t, x, y }; else return; } else top.push({ c, t, x, y });
      top.sort((u, v) => u.c - v.c); if (top.length > 3) top.pop();
    };
    const fits = k.turns.map((s, t) => t).filter(t => k.turns[t].box.x1 <= b.x1 - b.x0 + 1e-9 && k.turns[t].box.y1 <= b.y1 - b.y0 + 1e-9);
    if (!fits.length) return;
    for (let q = 0; q < 24; q++) {
      const t = q % 2 ? p.turn : fits[(R() * fits.length) | 0], s = k.turns[t];
      look(t, clampX(s, p.x + (R() - 0.5) * k.reach * 0.5), clampY(s, p.y + (R() - 0.5) * k.reach * 0.5));
    }
    for (let q = 0; q < 44; q++) {
      const t = fits[(R() * fits.length) | 0], s = k.turns[t];
      look(t, b.x0 + R() * (b.x1 - b.x0 - s.box.x1), b.y0 + R() * (b.y1 - b.y0 - s.box.y1));
      if (top[0].c === 0) break;
    }
    let best = top[0];
    for (const start of top) {
      let c = start, sx = k.reach * 0.06, sy = sx;
      const s = k.turns[c.t], end = k.reach * 0.0005;
      while ((sx > end || sy > end) && c.c > 0) {
        const m = R(); let dx = 0, dy = 0;
        if (m < 0.4) dx = sx; else if (m < 0.8) dy = sy; else { dx = sx; dy = R() < 0.5 ? sy : -sy; }
        let ok = false;
        for (const g of [1, -1]) {
          const x = clampX(s, c.x + g * dx), y = clampY(s, c.y + g * dy), v = this.costAt(i, s, x, y, c.c);
          if (v < c.c) { c = { c: v, t: c.t, x, y }; ok = true; break; }
        }
        const f = ok ? 1.1 : 0.55;
        if (dx) sx *= f; if (dy) sy *= f;
      }
      if (c.c < best.c) best = c;
      if (best.c === 0) break;
    }
    if (best.c < now) { p.turn = best.t; p.x = best.x; p.y = best.y; this.measureOne(i, this.items.length); }
  }

  /** Move parts until none overlap. Gives up after `patience` rounds without progress. */
  settle(time: Clock, patience = 60, strikes = 2): boolean {
    const n = this.items.length;
    this.price = new Float64Array(n * n).fill(1); this.outPrice = new Float64Array(n).fill(1);
    let sum = this.measure(), least = sum, kept = this.copy();
    if (sum === 0) return true;
    for (let s = 0; s < strikes; s++) {
      const before = least; let idle = 0;
      while (idle < patience) {
        const bad: number[] = [];
        for (let i = 0; i < n; i++) { let v = this.out[i]; for (let j = 0; j < n && !v; j++) v = this.loss[i * n + j]; if (v) bad.push(i); }
        for (let i = bad.length - 1; i > 0; i--) { const j = (this.rand() * (i + 1)) | 0; [bad[i], bad[j]] = [bad[j], bad[i]]; }
        for (const i of bad) {
          let v = this.out[i]; for (let j = 0; j < n && !v; j++) v = this.loss[i * n + j];
          if (v) this.relocate(i);
        }
        sum = this.total();
        if (sum === 0) return true;
        if (sum < least) { if (sum < least * 0.98) idle = 0; least = sum; kept = this.copy(); } else idle++;
        let max = 0;
        for (let i = 0; i < n * n; i++) if (this.loss[i] > max) max = this.loss[i];
        for (let i = 0; i < n; i++) if (this.out[i] > max) max = this.out[i];
        for (let i = 0; i < n * n; i++) this.price[i] = this.loss[i] ? this.price[i] * (1.2 + 0.8 * this.loss[i] / max) : Math.max(1, this.price[i] * 0.95);
        for (let i = 0; i < n; i++) this.outPrice[i] = this.out[i] ? this.outPrice[i] * (1.2 + 0.8 * this.out[i] / max) : Math.max(1, this.outPrice[i] * 0.95);
        if (time.over()) { this.items = kept; return false; }
      }
      this.items = kept.map(i => ({ ...i })); this.measure();
      if (least >= before * 0.98) break;
    }
    return false;
  }

  /** The right edge of the parts. */
  reach(): number { return this.items.reduce((m, p) => Math.max(m, p.x + p.kind.turns[p.turn].box.x1), this.area.box.x0); }
}

/**
 * Push the parts to the left so that they need the shortest length, for the biggest leftover.
 * `cut(length)` gives the area cut off at that length. The board must be free of overlaps.
 */
export function squeeze(board: Board, cut: (length: number) => Area, time: Clock, onBetter?: (length: number) => void): number {
  const R = board.rand, x0 = board.area.box.x0, full = board.area;
  let best = board.copy(), len = board.reach() - x0, fails = 0;
  const least = Math.max(...board.items.map(p => Math.min(...p.kind.turns.filter(t => t.box.y1 <= full.box.y1 - full.box.y0 + 1e-9).map(t => t.box.x1))));
  const pool: { items: Placed[]; len: number }[] = [];
  const begin = performance.now(); let rate = 0.01;
  while (!time.over() && len > least * 1.0005) {
    const goal = Math.max(least, len * (1 - rate)), at = x0 + R() * goal, shift = len - goal;
    for (const p of board.items) {
      const s = p.kind.turns[p.turn];
      if (p.x + s.box.x1 / 2 > at) p.x -= shift;
      p.x = Math.max(x0, Math.min(x0 + goal - s.box.x1, p.x));
    }
    board.area = cut(goal);
    if (board.settle(time, 40, 2)) {
      len = board.reach() - x0; best = board.copy(); fails = 0; pool.length = 0; onBetter?.(len);
      if (rate < 0.004) rate *= 1.15;
    } else {
      fails++; pool.push({ items: board.copy(), len: goal });
      rate = Math.max(0.0006, rate * 0.6);
      board.items = best.map(i => ({ ...i }));
      if (fails % 2 === 0 && board.items.length > 2) { // shake: swap two parts of different kinds
        const big = board.items.map((p, i) => i).sort((a, b) => board.items[b].kind.area - board.items[a].kind.area).slice(0, Math.max(3, Math.ceil(board.items.length * 0.6)));
        const a = board.items[big[(R() * big.length) | 0]], other = big.map(i => board.items[i]).filter(p => p.kind !== a.kind);
        const b = other.length ? other[(R() * other.length) | 0] : null;
        if (b) { [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y]; board.area = cut(len); for (const p of [a, b]) { const s = p.kind.turns[p.turn], f = board.area.box; p.x = Math.max(f.x0, Math.min(f.x1 - s.box.x1, p.x)); p.y = Math.max(f.y0, Math.min(f.y1 - s.box.y1, p.y)); } if (!board.settle(time, 40, 2)) board.items = best.map(i => ({ ...i })); }
      }
    }
    if (performance.now() - begin < 0) break;
  }
  board.items = best; board.area = full;
  return len;
}
