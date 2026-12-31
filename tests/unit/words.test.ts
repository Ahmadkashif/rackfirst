import { best } from "../../src/site/fit.ts";
import { expect, test } from "vitest";
import { rect } from "../../src/engine/geom.ts";
import { leftovers } from "../../src/engine/leftover.ts";
import { makePlan } from "../../src/engine/plan.ts";
import { build } from "../../src/engine/shapes.ts";
import { cutWords } from "../../src/engine/ticket.ts";
import { toRegion } from "../../src/engine/contour.ts";
import { parseSize, shapeSize, size } from "../../src/product/units.ts";

test("sizes are read the way shops write them", () => {
  const inch = (t: string) => { const v = parseSize(t, "in"); return v === null ? null : Math.round(v / 25.4 * 1e4) / 1e4; };
  for (const [t, v] of [["12 1/2", 12.5], ["12-1/2", 12.5], ["3/16", 0.1875], ["4' 6\"", 54], ["4' 6 1/2", 54.5], ["4'", 48], [".25", 0.25], ["300 mm", 11.811], ["1,200", 1200], ["12.5\"", 12.5], ["abc", null], ["", null], ["1/0", null], ["-4", null]] as const) expect(inch(t), t).toBe(v);
  expect(parseSize("12,5", "mm")).toBe(12.5); expect(parseSize("1 in", "mm")).toBe(25.4);
  expect(size(12.5 * 25.4, "in")).toBe('12 1/2"'); expect(size(300, "in")).toBe('11 13/16"'); expect(size(301, "in")).toBe('11.85"'); expect(size(12.34, "mm")).toBe("12.3 mm");
  expect(shapeSize(254, 254, 254 * 254, "in")).not.toContain("odd"); expect(shapeSize(254, 254, 40000, "in")).toContain("odd shape");
});
test("a cut never runs off the metal, and an arm that is too thin doesn't make an L worth keeping", () => {
  const L = toRegion(build({ kind: "corner", w: 1000, h: 800, cw: 600, ch: 500, at: "tr" })), one = { outer: [[6, 6], [500, 6], [500, 200], [6, 200]] as [number, number][], holes: [] };
  const [q] = leftovers(L, [one], { gap: 5, minWidth: 100, minArea: 20000 }); expect(q).toBeTruthy(); for (const [x, y] of q.cut) { expect(x).toBeLessThanOrEqual(1000.01); expect(y).toBeLessThanOrEqual(x > 400.01 ? 300.01 : 800.01); }
  const [s] = leftovers(rect(1000, 560), [{ outer: [[6, 6], [860, 6], [860, 515], [6, 515]], holes: [] }], { gap: 5, minWidth: 100, minArea: 20000 });
  expect(s.from).toBe("side"); expect(cutWords(s.cut, v => `${Math.round(v)} mm`)).toBe("Straight cut from bottom to top, 865 mm from the left");
});
test("100 parts on 40 pieces are planned in under a minute", { timeout: 90_000 }, () => {
  const t = performance.now(), parts = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `p${i}`, material: "m", region: i % 3 ? toRegion(build({ kind: "corner", w: 150 + i * 14, h: 120 + i * 9, cw: 60, ch: 50, at: "tr" })) : toRegion(build({ kind: "disc", d: 120 + i * 9 })), qty: 5, grain: "none" as const, flip: true }));
  const rack = Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, material: "m", region: i % 2 ? rect(300 + i * 17, 250 + i * 8) : toRegion(build({ kind: "corner", w: 400 + i * 15, h: 350 + i * 9, cw: 150, ch: 140, at: "br" })) }));
  const p = makePlan({ parts, rack, sheets: [{ id: "s", material: "m", width: 2438, height: 1219, price: 100 }], gap: 5, margin: 6, minWidth: 100, minArea: 25000, ms: 20_000 }), s = (performance.now() - t) / 1000;
  console.log(`100 parts, 40 pieces: ${s.toFixed(1)} s, ${p.onRack} from the rack, cost ${p.cost}`);
  expect(p.missing).toEqual([]); expect(p.groups.flatMap(g => g.layouts).reduce((n, l) => n + l.parts.length, 0)).toBe(100); expect(s).toBeLessThan(60);
});

test("the live plate on the home page never loses parts when it gets bigger", () => {
  const f = (cw: number, ch: number, on: number) => ({ cw, ch, on, parts: [`${on}`], back: [] });
  expect(best(f(10, 18, 14), [f(28, 18, 15), f(28, 30, 12)])).toEqual({ ...f(28, 18, 15), cw: 10 });
  expect(best(f(30, 18, 11), [f(28, 18, 15)]).on).toBe(11); // the old layout may not fit a smaller plate
  expect(best(f(10, 18, 17), [f(28, 18, 15)]).on).toBe(17);
});
