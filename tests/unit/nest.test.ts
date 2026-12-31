import { test } from "vitest";
import assert from "node:assert/strict";
import { combine, mapRegion, mover, offset, rect, regionArea, type Region } from "../../src/engine/geom.ts";
import { keepClear } from "../../src/engine/fill.ts";
import { circle, toRegion } from "../../src/engine/contour.ts";
import { clash, makeArea, makeKind, rng, sticksOut } from "../../src/engine/nest.ts";

const area = (g: Region[]) => g.reduce((s, r) => s + regionArea(r), 0);
const L: Region = { outer: [[0, 0], [100, 0], [100, 20], [20, 20], [20, 80], [0, 80]], holes: [] };
const ring: Region = { outer: [[0, 0], [90, 0], [90, 90], [0, 90]], holes: [[[20, 20], [20, 70], [70, 70], [70, 20]]] };
const tri: Region = { outer: [[0, 0], [60, 0], [0, 40]], holes: [] };
const all = [{ deg: 0, mirror: false }, { deg: 90, mirror: false }, { deg: 37, mirror: true }, { deg: 180, mirror: false }];

test("the quick overlap test agrees with an exact area on 20,000 random pairs, on and off a grid", () => {
  const r = rng(5), kinds = [rect(40, 30), rect(100, 10), L, ring, tri].map((g, i) => makeKind(String(i), g, all));
  let both = 0;
  for (let n = 0; n < 20000; n++) {
    const a = kinds[(r() * 5) | 0], b = kinds[(r() * 5) | 0], s = a.turns[(r() * a.turns.length) | 0], t = b.turns[(r() * b.turns.length) | 0];
    const g = n % 2 ? 5 : 0.0001, x = Math.round((r() - 0.5) * 200 / g) * g, y = Math.round((r() - 0.5) * 200 / g) * g;
    const real = area(combine("both", [s.body], [mapRegion(t.body, mover(0, x, y))])), said = clash(s, 0, 0, t, x, y);
    if (real > 0.5) { both++; assert.equal(said, true, `missed ${a.key} ${b.key} ${x} ${y} area ${real}`); }
    if (real === 0) assert.equal(said, false, `false alarm ${a.key} ${b.key} ${x} ${y}`);
  }
  assert.ok(both > 4000);
});

test("sticking out of an odd piece is always seen", () => {
  const r = rng(6), piece: Region = { outer: [[0, 0], [300, 0], [300, 120], [160, 120], [160, 260], [0, 260]], holes: [[[60, 60], [60, 90], [90, 90], [90, 60]]] };
  const a = makeArea(piece), kinds = [rect(40, 30), L, ring, tri].map((g, i) => makeKind(String(i), g, all)); let inside = 0;
  for (let n = 0; n < 20000; n++) {
    const s = kinds[(r() * 4) | 0].turns[(r() * 2) | 0], g = n % 2 ? 5 : 0.0001, x = Math.round(r() * 300 / g) * g, y = Math.round(r() * 260 / g) * g;
    const out = area(combine("minus", [mapRegion(s.body, mover(0, x, y))], offset([piece], 0.02, "pointed"))), said = sticksOut(s, x, y, a);
    if (out > 0.5) assert.equal(said, true, `missed at ${x} ${y}: ${out}`);
    if (area(combine("minus", [mapRegion(s.body, mover(0, x, y))], [piece])) === 0) { inside++; assert.equal(said, false, `false alarm at ${x} ${y}`); }
  }
  assert.ok(inside > 1000);
});

// found by the checker in a real plan: an edge that starts a hair past the shared window still crosses it
test("a round part over the straight edge of another is seen from both sides", () => {
  const IN = 25.4, kind = (key: string, r: Region) => makeKind(key, { outer: keepClear(r, 4.7625).outer, holes: [] }, [0, 90, 45, 135].map(deg => ({ deg, mirror: false })));
  const disc = kind("disc", toRegion({ outer: circle(6 * IN, 6 * IN, 6 * IN), holes: [] })).turns, side = kind("side", { outer: [[0, 0], [30 * IN, 0], [30 * IN, 12 * IN], [18 * IN, 24 * IN], [0, 24 * IN]], holes: [] }).turns;
  for (const d of disc) {
    assert.ok(clash(d, 3.9687000000000126, 606.8149733448457, side[0], 4.849234936802787, 3.9687)); assert.ok(clash(side[0], 4.849234936802787, 3.9687, d, 3.9687000000000126, 606.8149733448457));
    // slide it slowly over the edge, so that every corner passes the window's border
    for (let y = 596; y < 617; y += 0.00037) if (!clash(d, 90, y, side[0], 4, 4) || !clash(side[0], 4, 4, d, 90, y)) assert.fail(`missed at ${y}`);
  }
});
