import { expect, test } from "vitest";
import { measure } from "../../src/engine/camera.ts";
import type { Pt } from "../../src/engine/geom.ts";
import { PAPER, snap } from "../../src/engine/photo.ts";
import { grey, H, IN, piece, seen, sheet, W, zoomed } from "../plate.ts";

const sides = (p: Pt[]) => p.map((q, i) => Math.hypot(q[0] - p[(i + 1) % p.length][0], q[1] - p[(i + 1) % p.length][1]) / IN), miss = (p: Pt[], d: number): Pt[] => p.map(([x, y], i) => [x + d * Math.cos(i * 2.4), y + d * Math.sin(i * 2.4)]);
const worst = (p: Pt[]) => { const t = sides(piece); return Math.max(...sides(p).map((s, i) => Math.abs(s - t[i]))); };

test("shaky taps are pulled to the true edges, and the sides come out within 1/16 inch", () => {
  const r = snap(grey(), [miss(sheet, 7), miss(seen, 8)], 17), m = measure(r.flat[0], r.flat[1], PAPER.letter, { width: W, height: H });
  expect(worst(m.points)).toBeLessThan(1 / 16); expect(m.off).toBeLessThan(1.5);
  expect(worst(measure(miss(sheet, 7), miss(seen, 8), PAPER.letter, { width: W, height: H }).points)).toBeGreaterThan(1 / 16); // the taps alone would not do
});
test("a zoomed photo is off by up to 1/4 inch alone, and right with the lens from the photo's own data or a tape", () => {
  const r = snap(grey(zoomed.paper, zoomed.piece), [miss(zoomed.paper, 7), miss(zoomed.piece, 8)], 17), size = { width: W, height: H }, [a, b] = r.flat;
  expect(worst(measure(a, b, PAPER.letter, size).points)).toBeLessThan(1 / 4);
  expect(worst(measure(a, b, PAPER.letter, { ...size, zoom35: zoomed.lens }).points)).toBeLessThan(1 / 16);
  expect(worst(measure(a, b, PAPER.letter, size, [{ from: b[0], to: b[1], mm: 36 * IN }, { from: b[5], to: b[0], mm: 24 * IN }]).points)).toBeLessThan(1 / 8);
});
test("the wrong paper size gives sides that are far off, so a tape on a side shows it", () => {
  const m = sides(measure(sheet, seen, PAPER.ledger, { width: W, height: H }).points), t = sides(piece); expect(Math.max(...m.map((s, i) => Math.abs(s - t[i])))).toBeGreaterThan(3);
});
test("corners that make no sheet of paper are refused or reported as far off", () => {
  let off = 99; try { off = measure([[0, 0], [10, 0], [900, 5], [20, 900]], seen, PAPER.letter, { width: W, height: H }).off; } catch (e) { expect((e as Error).message).toMatch(/yellow points/); }
  expect(off).toBeGreaterThan(6);
});
test("a tape puts the scale right", () => {
  const m = measure(sheet, seen, PAPER.a4, { width: W, height: H }, [{ from: seen[0], to: seen[1], mm: 36 * IN }, { from: seen[5], to: seen[0], mm: 24 * IN }]); expect(Math.abs(sides(m.points)[0] - 36)).toBeLessThan(1);
});
