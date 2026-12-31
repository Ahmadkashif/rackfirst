/** The live piece on the home page: a made-up leftover with a missing corner, and one made-up job. Fitted by the real engine. */
import { circle, line, toRegion, type Drawing } from "../engine/contour.ts";
import { makePlan } from "../engine/plan.ts";
import { build, path } from "../engine/shapes.ts";
import { shown } from "../engine/ticket.ts";

const IN = 25.4, T = Math.tan(Math.PI / 8), hole = (...h: [number, number, number][]) => h.map(([x, y, d]) => circle(x, y, d / 2));
const inch = (d: Drawing): Drawing => { const c = (o: Drawing["outer"]) => o.map(([x, y, b]) => [x * IN, y * IN, b] as [number, number, number]); return { outer: c(d.outer), holes: d.holes.map(c) }; };
const JOB: [string, number, Drawing][] = [
  ["Bracket", 9, { outer: [[0, 0, 0], [11, 0, 0], [11, 2.5, 0], [3.5, 9, 0], [0, 9, 0]], holes: hole([1.5, 1.5, 0.56], [9.5, 1.25, 0.56], [1.5, 7.5, 0.56]) }],
  ["Plate", 2, { outer: line([[0, 0], [22, 0], [22, 15], [0, 15]]), holes: hole([2, 2, 0.69], [20, 2, 0.69], [20, 13, 0.69], [2, 13, 0.69]) }],
  ["Foot ring", 3, build({ kind: "ring", d: 13, hole: 6 })],
  ["Post base", 6, { outer: [[1, 0, 0], [7, 0, T], [8, 1, 0], [8, 7, T], [7, 8, 0], [1, 8, T], [0, 7, 0], [0, 1, T]], holes: hole([1.25, 1.25, 0.69], [6.75, 1.25, 0.69], [6.75, 6.75, 0.69], [1.25, 6.75, 0.69]) }],
];
export const PIECE = { w: 64, h: 44 }, TOTAL = JOB.reduce((s, j) => s + j[1], 0);
export interface Fit { cw: number; ch: number; on: number; parts: string[]; back: string[] }
export function fit(cw: number, ch: number, ms = 260): Fit {
  const region = toRegion(inch(build({ kind: "corner", ...PIECE, cw, ch, at: "tr" })));
  const plan = makePlan({ parts: JOB.map(([name, qty, d], i) => ({ id: String(i), name, material: "m", region: toRegion(inch(d)), qty, grain: "none", flip: true })), rack: [{ id: "r", material: "m", region }], sheets: [], gap: 5, margin: 6, minWidth: 150, minArea: 90000, ms });
  const l = plan.groups[0]?.layouts[0], d = (g: Drawing) => path(g, (x, y) => [Math.round(x / IN * 100) / 100, Math.round((PIECE.h - y / IN) * 100) / 100], true);
  return { cw, ch, on: plan.onRack, parts: l ? shown(l.parts.map(p => ({ ...p, name: "", job: "", shape: inch(JOB[+p.id][2]) }))).parts.map(p => d(p.drawing)) : [], back: l ? l.leftovers.map(q => d({ outer: q.region.outer.map(([x, y]) => [x, y, 0]), holes: [] })) : [] };
}

/** A layout that fits a plate also fits it when less of the corner is gone. So more metal never shows fewer parts, however little time the search had. */
export function best(now: Fit, past: Fit[]): Fit {
  const old = past.filter(p => p.cw >= now.cw && p.ch >= now.ch).reduce<Fit | null>((a, p) => (!a || p.on > a.on ? p : a), null);
  return old && old.on > now.on ? { ...old, cw: now.cw, ch: now.ch } : now;
}
