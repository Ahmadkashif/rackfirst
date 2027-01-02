import { circle, line, type Drawing } from "../engine/contour.ts";
import { build } from "../engine/shapes.ts";

/** Parts of the sample shop, in inches. The website draws the same ones. */
export const holes = (...h: [number, number, number][]) => h.map(([x, y, d]) => circle(x, y, d / 2));
export const SAMPLE_PARTS = {
  tread: { outer: [[0, 0, 0], [11, 0, 0], [11, 2.5, 0], [3.5, 9, 0], [0, 9, 0]], holes: holes([1.5, 1.5, 0.56], [9.5, 1.25, 0.56], [1.5, 7.5, 0.56]) } as Drawing,
  ring: build({ kind: "ring", d: 14, hole: 7 }),
  guard: { outer: line([[0, 0], [30, 0], [30, 12], [18, 24], [0, 24]]), holes: [[[6, 8, 0], [18, 8, 1], [18, 14, 0], [6, 14, 1]]] } as Drawing,
  cover: build({ kind: "rect", w: 34, h: 20 }),
};
