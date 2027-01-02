/** Every choice a person can pick gets its ordinary case here, not only the ones the sample shop uses. */
import { expect, test } from "vitest";
import { measure } from "../../src/engine/camera.ts";
import { toRegion } from "../../src/engine/contour.ts";
import { readDxf } from "../../src/engine/dxf.ts";
import { box, type Pt, regionArea } from "../../src/engine/geom.ts";
import { PAPER } from "../../src/engine/photo.ts";
import { makePlan, turnsFor } from "../../src/engine/plan.ts";
import { withoutStrips } from "../../src/engine/leftover.ts";
import { build, sound, type Typed } from "../../src/engine/shapes.ts";
import { shapeSize } from "../../src/product/units.ts";
import { H, IN, piece, see, seen, W } from "../plate.ts";

const PI = Math.PI, at = ["tl", "tr", "bl", "br"] as const;
const hit = (p: Pt, r: Pt[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

const plain: [Typed, number, number, number][] = [
  [{ kind: "rect", w: 400, h: 200 }, 400, 200, 80000], [{ kind: "triangle", w: 400, h: 200 }, 400, 200, 40000],
  [{ kind: "disc", d: 300 }, 300, 300, PI * 150 ** 2], [{ kind: "ring", d: 300, hole: 100 }, 300, 300, PI * (150 ** 2 - 50 ** 2)],
];
test.each(plain)("shape %j has the right size and area", (t, w, h, area) => {
  const r = toRegion(build(t)), b = box(r.outer); expect(b.x1 - b.x0).toBeCloseTo(w, 0); expect(b.y1 - b.y0).toBeCloseTo(h, 0); expect(Math.abs(regionArea(r)) / area).toBeCloseTo(1, 2);
});
test.each(at.flatMap(a => (["corner", "slant"] as const).map(k => [k, a] as const)))("shape %s with the %s corner gone", (kind, a) => {
  const r = toRegion(build({ kind, w: 400, h: 200, cw: 120, ch: 80, at: a })); expect(Math.abs(regionArea(r))).toBeCloseTo(80000 - 9600 / (kind === "slant" ? 2 : 1), 0);
  for (const c of at) expect(hit([c[1] === "l" ? 10 : 390, c[0] === "b" ? 10 : 190], r.outer), c).toBe(c !== a);
});
test.each(Object.keys(PAPER) as (keyof typeof PAPER)[])("a photo with %s paper gives true sides", k => {
  const [l, s] = PAPER[k], x = 4 * IN, y = 1 * IN, sheet = ([[x, y], [x + l, y], [x + l, y + s], [x, y + s]] as Pt[]).map(see());
  const m = measure(sheet, seen, PAPER[k], { width: W, height: H }).points, long = (p: Pt[], i: number) => Math.hypot(p[i][0] - p[(i + 1) % 6][0], p[i][1] - p[(i + 1) % 6][1]);
  for (let i = 0; i < 6; i++) expect(Math.abs(long(m, i) - long(piece, i)), `side ${i}`).toBeLessThan(IN / 16);
});
test.each([["Inches", 25.4], ["Millimetres", 1], ["Centimetres", 10], ["Feet", 304.8], ["Metres", 1000]])("a drawing read in %s", (_, scale) => {
  const r = readDxf("0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\n0\n10\n0\n20\n0\n40\n2\n0\nENDSEC\n0\nEOF\n", { scale }), b = box(toRegion(r.parts[0]).outer); expect(b.x1 - b.x0).toBeCloseTo(4 * scale, 1);
});
test.each([["none", [0, 45, 90, 135, 180, 225, 270, 315]], ["along", [0, 180]], ["across", [90, 270]]] as const)("grain %s, flipped or not", (grain, turns) => {
  for (const flip of [false, true]) {
    expect([...new Set(turnsFor(grain, flip).map(t => t.deg))].sort((a, b) => a - b)).toEqual(turns); expect(turnsFor(grain, flip).some(t => t.mirror)).toBe(flip);
    const shape = { outer: [[0, 0], [300, 0], [300, 60], [60, 100], [0, 100]] as Pt[], holes: [] };
    const p = makePlan({ parts: [{ id: "a", name: "A", material: "m", region: shape, qty: 5, grain, flip }], rack: [{ id: "r", material: "m", region: { outer: [[0, 0], [700, 0], [700, 700], [0, 700]], holes: [] } }], sheets: [], gap: 4, margin: 6, minWidth: 100, minArea: 30000, ms: 400 });
    const put = p.groups.flatMap(g => g.layouts).flatMap(l => l.parts); expect(put).toHaveLength(5); for (const q of put) { expect(turns).toContain(((q.deg % 360) + 360) % 360); if (!flip) expect(q.mirror).toBe(false); }
  }
});
test.each((["top", "bottom", "left", "right"] as const).flatMap(edge => [0, 60, 100].map(from => [edge, from] as const)))("a round bite out of the %s side, %d from the corner", (edge, from) => {
  const up = edge === "left" || edge === "right", [w, h] = up ? [200, 400] : [400, 200], r = toRegion(sound(build({ kind: "bite", w, h, cw: 120, ch: 60, from, edge }))), b = box(r.outer);
  expect(b.x1 - b.x0).toBeCloseTo(w, 0); expect(b.y1 - b.y0).toBeCloseTo(h, 0); expect(regionArea(r)).toBeCloseTo(80000 - PI * 60 ** 2 / 2, -2);
  const gone = (e: string) => { const s = from + 60; return (e === "top" ? [s, h - 30] : e === "bottom" ? [s, 30] : e === "left" ? [30, s] : [w - 30, s]) as Pt; }; expect(hit(gone(edge), r.outer)).toBe(false); expect(hit([w / 2 + 1, h / 2 + 1], r.outer)).toBe(true);
  expect(hit(edge === "top" ? [from + 60, 30] : edge === "bottom" ? [from + 60, h - 30] : edge === "left" ? [w - 30, from + 60] : [30, from + 60], r.outer)).toBe(true);
});
test("a round bite that can't be is refused", () => {
  const b = (x: object) => () => build({ kind: "bite", w: 400, h: 200, cw: 120, ch: 60, from: 100, edge: "top", ...x } as Typed);
  expect(b({ from: 280 })).not.toThrow(); expect(b({ from: 281 })).toThrow("within its side"); expect(b({ from: -1 })).toThrow("within its side"); expect(b({ ch: 61 })).toThrow("half as deep"); expect(b({ cw: 400, ch: 200, from: 0 })).toThrow("less deep"); expect(b({ ch: 0 })).toThrow("depth of the bite");
});
test("a strip too narrow to keep doesn't count in the size of a piece", () => {
  const q = (v: number) => v * 25.4, at = (p: Pt[]) => withoutStrips({ outer: p.map(([x, y]) => [q(x), q(y)] as Pt), holes: [] }, q(4));
  // 28 x 26, with a strip of 3/16 up its left side to 48
  const strip = at([[0, 0], [28.1875, 0], [28.1875, 26], [0.1875, 26], [0.1875, 48], [0, 48]])!; expect(strip.w / 25.4).toBeCloseTo(28.19, 1); expect(strip.h / 25.4).toBeCloseTo(26, 1);
  const beside = at([[0, 0], [0.1875, 0], [0.1875, 22], [28.1875, 22], [28.1875, 48], [0, 48]])!; expect(beside.h / 25.4).toBeCloseTo(26, 1);
  expect(at([[0, 0], [40, 0], [40, 26], [5, 26], [5, 48], [0, 48]])).toBeNull(); // an arm as wide as the shop keeps
  expect(at([[0, 0], [40, 0], [40, 26], [3.9, 26], [3.9, 48], [0, 48]])!.h / 25.4).toBeCloseTo(26, 1);
  for (const [t] of plain) expect(withoutStrips(toRegion(build(t)), 50), t.kind).toBeNull(); for (const edge of ["top", "left"] as const) expect(withoutStrips(toRegion(build({ kind: "bite", w: 1473, h: 863, cw: 400, ch: 200, from: 300, edge })), q(4))).toBeNull();
  expect(shapeSize(q(28.1875), q(48), 470000, "in", { w: q(28), h: q(26) })).toBe('odd shape, 28 3/16" x 48" overall, 28" x 26" without the narrow strip, 5.1 sq ft'); expect(shapeSize(q(28), q(26), q(28) * q(26), "in", null)).toBe('28" x 26", 5.1 sq ft');
});
