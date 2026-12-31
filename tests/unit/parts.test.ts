import { test } from "vitest";
import assert from "node:assert/strict";
import { box, combine, rect, regionArea, mapRegion, mover, type Region, type Pt } from "../../src/engine/geom.ts";
import { circle, cutLength, flatten, line, toRegion, type Drawing } from "../../src/engine/contour.ts";
import { DxfError, readDxf, writeDxf } from "../../src/engine/dxf.ts";
import { check } from "../../src/engine/check.ts";
import { leftovers } from "../../src/engine/leftover.ts";
import { makePlan, turnsFor } from "../../src/engine/plan.ts";
import { homography, outline, project } from "../../src/engine/photo.ts";

const near = (a: number, b: number, e: number, m = "") => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);
const dxf = (ents: (string | number)[], head: (string | number)[] = [9, "$INSUNITS", 70, 4], extra: (string | number)[] = []) => [0, "SECTION", 2, "HEADER", ...head, 0, "ENDSEC", ...extra, 0, "SECTION", 2, "ENTITIES", ...ents, 0, "ENDSEC", 0, "EOF"].join("\n");
const L = (x1: number, y1: number, x2: number, y2: number, layer = "0") => [0, "LINE", 8, layer, 10, x1, 20, y1, 11, x2, 21, y2];

test("lines in any order and direction, with an arc, become one outline; a circle is its hole", () => {
  const r = readDxf(dxf([...L(100, 0, 0, 0), ...L(0, 50, 0, 0), ...L(100, 0, 100, 50), 0, "ARC", 8, 0, 10, 50, 20, 50, 40, 50, 50, 0, 51, 180, 0, "CIRCLE", 8, 0, 10, 50, 20, 40, 40, 10]));
  assert.equal(r.parts.length, 1); assert.equal(r.parts[0].holes.length, 1);
  near(regionArea(toRegion(r.parts[0])), 5000 + Math.PI * 1250 - Math.PI * 100, 2);
  near(cutLength(r.parts[0]), 200 + Math.PI * 50 + Math.PI * 20, 0.01);
});
test("bulges, inches, blocks turned, mirrored and in rows", () => {
  const slot = [0, "LWPOLYLINE", 8, 0, 70, 1, 10, 0, 20, 0, 10, 4, 20, 0, 42, 1, 10, 4, 20, 2, 10, 0, 20, 2, 42, 1];
  const blocks = [0, "SECTION", 2, "BLOCKS", 0, "BLOCK", 2, "S", 10, 0, 20, 0, ...slot, 0, "ENDBLK", 0, "ENDSEC"];
  const r = readDxf(dxf([0, "INSERT", 8, 0, 2, "S", 10, 10, 20, 0, 50, 90, 41, -1, 0, "INSERT", 8, 0, 2, "S", 10, 30, 20, 0, 70, 3, 44, 12], [9, "$INSUNITS", 70, 1], blocks));
  assert.equal(r.parts.length, 4); assert.equal(r.units, "inches");
  for (const p of r.parts) near(regionArea(toRegion(p)), (8 + Math.PI) * 645.16, 6);
});
test("ellipse and spline", () => {
  const r = readDxf(dxf([0, "ELLIPSE", 8, 0, 10, 0, 20, 0, 11, 40, 21, 0, 40, 0.5, 41, 0, 42, 6.283185307179586, 0, "SPLINE", 8, 0, 70, 8, 71, 2, 40, 0, 40, 0, 40, 0, 40, 1, 40, 1, 40, 2, 40, 2, 40, 3, 40, 3, 40, 4, 40, 4, 40, 4,
    ...[[1, 0, 1], [1, 1, .7071067811865476], [0, 1, 1], [-1, 1, .7071067811865476], [-1, 0, 1], [-1, -1, .7071067811865476], [0, -1, 1], [1, -1, .7071067811865476], [1, 0, 1]].flatMap(([x, y, w]) => [10, 200 + x * 30, 20, y * 30, 41, w])]));
  assert.equal(r.parts.length, 2);
  const a = r.parts.map(p => regionArea(toRegion(p))).sort((x, y) => x - y);
  near(a[0], Math.PI * 800, 3, "ellipse"); near(a[1], Math.PI * 900, 3, "circle as a spline");
});
test("names what it can't use, skips bend lines, closes small gaps, drops doubles", () => {
  const r = readDxf(dxf([...L(0, 0, 100, 0), ...L(100, 0, 100, 50), ...L(100, 50.15, 0, 50), ...L(0, 50, 0, 0), ...L(0, 50, 0, 0), ...L(0, 25, 100, 25, "BEND"), ...L(300, 0, 320, 0), 0, "TEXT", 8, 0, 1, "hi"]));
  assert.equal(r.parts.length, 1); assert.equal(r.parts[0].holes.length, 0);
  assert.equal(r.layers.find(l => l.name === "BEND")!.used, false);
  assert.match(r.notes.join(" "), /gaps of up to 0\.15.*1 line did not close.*Left out 1 text/s);
});
test("files that aren't usable give a plain message, never a crash", () => {
  for (const t of ["", "hello", "0\nSECTION", "%PDF-1.7\n1 0 obj", "AutoCAD Binary DXF\r\n"]) assert.throws(() => readDxf(t), DxfError);
  assert.equal(readDxf(dxf([])).parts.length, 0);
});
test("an island inside a hole is a part of its own", () => {
  const sq = (a: number, b: number) => [...L(a, a, b, a), ...L(b, a, b, b), ...L(b, b, a, b), ...L(a, b, a, a)];
  const r = readDxf(dxf([...sq(0, 100), ...sq(20, 80), ...sq(40, 60)]));
  assert.equal(r.parts.length, 2); assert.deepEqual(r.parts.map(p => p.holes.length), [1, 0]);
});
test("what is written reads back the same, in mm and in inches", () => {
  const d: Drawing = { outer: [[0, 0, 0], [80, 0, 0.4142135623730951], [100, 20, 0], [100, 60, 0], [0, 60, 0]], holes: [circle(30, 30, 10)] };
  for (const unit of [1, 25.4]) {
    const r = readDxf(writeDxf([d.outer, ...d.holes].map(contour => ({ layer: "CUT", contour })), [], [{ name: "CUT", color: 7 }], unit));
    assert.equal(r.parts.length, 1); near(regionArea(toRegion(r.parts[0])), regionArea(toRegion(d)), 0.05); near(cutLength(r.parts[0]), cutLength(d), 0.01);
  }
});

test("the checker catches each kind of fault", () => {
  const p = (x: number, y: number, more = {}) => ({ name: `p${x}`, region: rect(50, 30), deg: 0, mirror: false, x, y, ...more }), s = rect(200, 100), r = { gap: 5, margin: 5 };
  assert.deepEqual(check(s, [p(5, 5), p(60, 5)], r), []);
  assert.match(check(s, [p(5, 5), p(58, 5)], r)[0], /3\.00 mm apart/);
  assert.match(check(s, [p(5, 5), p(30, 5)], r)[0], /overlap/);
  assert.match(check(s, [p(5, 5), p(5, 5)], r)[0], /overlap/);
  assert.match(check(s, [p(2, 5)], r)[0], /2\.00 mm from the edge/);
  assert.match(check(s, [p(180, 5)], r)[0], /leaves the piece/);
  assert.match(check(s, [p(5, 5)], { ...r, bad: [mapRegion(rect(10, 10), mover(0, 20, 20))] })[0], /bad area/);
  assert.match(check(s, [p(5, 5, { deg: 0, allowed: turnsFor("across", false) })], r)[0], /grain/);
});

test("leftovers: a straight cut, a corner cut and the drop inside a part", () => {
  const rules = { gap: 5, minWidth: 100, minArea: 20000 }, s = rect(1000, 500), at = (g: Region, x: number, y: number) => mapRegion(g, mover(0, x, y));
  const a = leftovers(s, [at(rect(300, 480), 10, 10)], rules);
  assert.equal(a.length, 1); assert.equal(a[0].from, "side"); near(a[0].area, 685 * 500, 1);
  const b = leftovers(s, [at(rect(480, 240), 10, 10)], rules);
  assert.equal(b[0].from, "corner"); near(b[0].area, 500000 - 495 * 255, 1);
  const c = leftovers(rect(520, 520), [{ outer: [[10, 10], [510, 10], [510, 510], [10, 510]], holes: [[[60, 60], [60, 460], [460, 460], [460, 60]]] }], rules);
  assert.equal(c.length, 1); assert.equal(c[0].from, "inside a part"); near(c[0].area, 390 * 390, 1);
  assert.deepEqual(leftovers(rect(520, 520), [at(rect(500, 500), 10, 10)], rules), []);
});

test("a week: rack first, new sheet for the rest, never dearer than without the rack, nothing lost", () => {
  const notch: Region = { outer: [[0, 0], [600, 0], [600, 300], [300, 300], [300, 600], [0, 600]], holes: [] };
  const plan = makePlan({
    parts: [{ id: "a", name: "Gusset", material: "steel 3", region: { outer: [[0, 0], [250, 0], [0, 250]], holes: [] }, qty: 6, grain: "none", flip: true }, { id: "b", name: "Door", material: "steel 3", region: rect(900, 700), qty: 2, grain: "along", flip: false }, { id: "c", name: "Giant", material: "steel 3", region: rect(9000, 100), qty: 1, grain: "none", flip: false }, { id: "d", name: "Alu", material: "alu 2", region: rect(100, 100), qty: 3, grain: "none", flip: false }],
    rack: [{ id: "r1", material: "steel 3", region: notch }, { id: "r2", material: "alu 2", region: rect(330, 130) }, { id: "r3", material: "brass", region: rect(900, 900) }],
    sheets: [{ id: "s1", material: "steel 3", width: 2500, height: 1250, price: 120 }], gap: 4, margin: 6, minWidth: 100, minArea: 30000, ms: 1500,
  });
  assert.equal(plan.cost, 120); assert.deepEqual(plan.missing, [{ id: "c", qty: 1, why: "too big" }]);
  assert.equal(plan.groups.flatMap(g => g.layouts).reduce((s, l) => s + l.parts.length, 0), 11); assert.ok(plan.onRack >= 8);
  assert.ok(!plan.groups.some(g => g.layouts.some(l => l.stock === "r3")));
  for (const l of plan.groups.flatMap(g => g.layouts)) for (const p of l.parts) if (p.id === "b") assert.ok(p.deg % 180 === 0);
});

test("a photo at an angle gives true sizes, whichever way the paper lies", () => {
  // a pinhole camera looking down at a slant
  const cam = (x: number, y: number): Pt => { const t = 0.6, z = 1500 + y * Math.sin(t), Y = y * Math.cos(t); return [2000 + 2600 * x / z, 1500 - 2600 * Y / z]; };
  const piece: Pt[] = [[-400, -300], [500, -300], [500, 100], [100, 100], [100, 350], [-400, 350]];
  for (const [w, h] of [[279.4, 215.9], [215.9, 279.4]]) {
    const paper: Pt[] = [[-150, 0], [-150 + w, 0], [-150 + w, -h], [-150, -h]];
    const o = outline(paper.map(p => cam(...p)), piece.map(p => cam(...p)), [279.4, 215.9]);
    const b = box(o.points); near(b.x1, 900, 0.01); near(b.y1, 650, 0.01); near(Math.abs(regionArea({ outer: o.points, holes: [] })), 900 * 650 - 400 * 250, 1);
  }
  const h = homography([[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [2, 0], [2, 3], [0, 3]]); near(project(h, [0.5, 0.5])[0], 1, 1e-9);
});
void combine; void flatten; void line;

test("rubbish after the end of a DXF file is left alone", () => {
  assert.equal(readDxf("0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\n0\n10\n0\n20\n0\n40\n20\n0\nENDSEC\n0\nEOF\nrubbish\nmore\nrubbish\n").parts.length, 1);
});
