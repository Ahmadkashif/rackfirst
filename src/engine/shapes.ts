/** Shapes made from typed sizes, and the checks every shape must pass before it is stored. */
import { atZero, circle, flatten, line, toRegion, type Contour, type Drawing } from "./contour.ts";
import { box, combine, regionArea, ringArea } from "./geom.ts";

export type Typed =
  | { kind: "rect"; w: number; h: number }
  | { kind: "corner"; w: number; h: number; cw: number; ch: number; at: "tl" | "tr" | "bl" | "br" }
  | { kind: "slant"; w: number; h: number; cw: number; ch: number; at: "tl" | "tr" | "bl" | "br" }
  | { kind: "bite"; w: number; h: number; cw: number; ch: number; from: number; edge: "top" | "bottom" | "left" | "right" }
  | { kind: "triangle"; w: number; h: number }
  | { kind: "disc"; d: number }
  | { kind: "ring"; d: number; hole: number };

export function build(t: Typed): Drawing {
  const n = (v: number, what: string) => { if (!(v > 0) || v > 20000) throw new Error(`${what} must be more than 0.`); return v; };
  if (t.kind === "disc" || t.kind === "ring") {
    const r = n(t.d, "The diameter") / 2;
    if (t.kind === "disc") return { outer: circle(r, r, r), holes: [] };
    if (!(t.hole > 0 && t.hole < t.d)) throw new Error("The hole must be smaller than the ring.");
    return { outer: circle(r, r, r), holes: [circle(r, r, t.hole / 2)] };
  }
  const w = n(t.w, "The width"), h = n(t.h, "The height");
  if (t.kind === "rect") return { outer: line([[0, 0], [w, 0], [w, h], [0, h]]), holes: [] };
  if (t.kind === "triangle") return { outer: line([[0, 0], [w, 0], [0, h]]), holes: [] };
  if (t.kind === "bite") {
    const wide = n(t.cw, "The width of the bite"), deep = n(t.ch, "The depth of the bite"), up = t.edge === "left" || t.edge === "right", [along, across] = up ? [h, w] : [w, h], x = t.from;
    if (!(x >= 0) || x + wide > along + 1e-6) throw new Error("The bite must lie within its side.");
    if (deep > wide / 2 + 1e-6) throw new Error("A round bite is at most half as deep as it is wide.");
    if (deep >= across) throw new Error("The bite must be less deep than the piece.");
    // drawn on the top side, then mirrored to the side it is on
    let c: Contour = [[0, 0, 0], [along, 0, 0], [along, across, 0], [x + wide, across, -2 * deep / wide], [x, across, 0], [0, across, 0]];
    c = c.filter((p, i) => { const q = c[(i + 1) % c.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
    const mirror = (f: (p: [number, number]) => [number, number]) => { const m = c.map(([p, q]) => f([p, q])); c = c.map((_, i) => { const k = c.length - 1 - i; return [...m[k], c[(k - 1 + c.length) % c.length][2]] as [number, number, number]; }); };
    if (t.edge === "bottom" || t.edge === "left") mirror(([p, q]) => [p, across - q]);
    if (up) mirror(([p, q]) => [q, p]);
    return { outer: c, holes: [] };
  }
  const a = n(t.cw, "The missing width"), b = n(t.ch, "The missing height");
  if (a >= w || b >= h) throw new Error("The missing corner must be smaller than the piece.");
  const p = t.kind === "corner" ? [[0, 0], [w, 0], [w, h - b], [w - a, h - b], [w - a, h], [0, h]] : [[0, 0], [w, 0], [w, h - b], [w - a, h], [0, h]];
  const fx = t.at === "tl" || t.at === "bl", fy = t.at === "bl" || t.at === "br";
  const q = p.map(([x, y]) => [fx ? w - x : x, fy ? h - y : y] as [number, number]);
  return { outer: line(fx !== fy ? q.reverse() : q), holes: [] };
}

/** Returns the shape moved to 0, 0, or throws a message in plain words. */
export function sound(d: Drawing, what = "This shape"): Drawing {
  const all: Contour[] = [d.outer, ...d.holes];
  if (all.reduce((s, c) => s + c.length, 0) > 20000) throw new Error(`${what} has too many points.`);
  for (const c of all) if (c.length < 2 || c.some(p => !p.every(Number.isFinite) || Math.abs(p[0]) > 1e6 || Math.abs(p[1]) > 1e6 || Math.abs(p[2]) > 1000)) throw new Error(`${what} has an outline that can't be read.`);
  const z = atZero(d), r = toRegion(z), b = box(r.outer), own = Math.abs(ringArea(r.outer));
  if (b.x1 < 1 || b.y1 < 1 || own < 1) throw new Error(`${what} is smaller than 1 mm. Check the units.`);
  if (b.x1 > 20000 || b.y1 > 20000) throw new Error(`${what} is larger than 20 metres. Check the units.`);
  const clean = combine("union", [{ outer: r.outer, holes: [] }]);
  if (clean.length !== 1 || clean[0].holes.length || Math.abs(regionArea(clean[0]) - own) > Math.max(1, own * 1e-3)) throw new Error(`${what} has an outline that crosses itself.`);
  const holes = r.holes.reduce((s, h) => s + Math.abs(ringArea(h)), 0);
  if (z.holes.length && Math.abs(combine("minus", [{ outer: r.outer, holes: [] }], r.holes.map(outer => ({ outer, holes: [] }))).reduce((s, g) => s + regionArea(g), 0) - (own - holes)) > Math.max(1, own * 1e-3)) throw new Error(`${what} has holes that overlap or leave the outline.`);
  return z;
}
export const areaOf = (d: Drawing) => regionArea(toRegion(d));
export const sizeOf = (d: Drawing) => { const b = box(flatten(d.outer)); return { w: b.x1 - b.x0, h: b.y1 - b.y0 }; };

/** SVG or PDF path, y up. */
export function path(d: Drawing | Contour[], f: (x: number, y: number) => [number, number] = (x, y) => [x, y], flipY = false): string {
  const cs = Array.isArray(d) ? d : [d.outer, ...d.holes], n = (v: number) => String(Math.round(v * 100) / 100);
  return cs.map(c => {
    const o = f(c[0][0], c[0][1]); let s = `M${n(o[0])} ${n(o[1])}`;
    c.forEach(([x, y, b], i) => {
      const q = c[(i + 1) % c.length], p = f(q[0], q[1]);
      if (!b) { if (i + 1 < c.length) s += `L${n(p[0])} ${n(p[1])}`; return; }
      const a = f(x, y), l = Math.hypot(p[0] - a[0], p[1] - a[1]), r = l / 2 / Math.sin(2 * Math.atan(Math.abs(b)));
      s += `A${n(r)} ${n(r)} 0 ${Math.abs(b) > 1 ? 1 : 0} ${(b > 0) !== flipY ? 1 : 0} ${n(p[0])} ${n(p[1])}`;
    });
    return s + "Z";
  }).join("");
}
