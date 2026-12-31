/**
 * What does the rack save? Public shapes, a made-up rack. node bench/rack.ts <design|held> <seconds>
 * Three ways on the same week: new sheet only; the rack tried by bounding boxes, as someone with a tape measure would; ours.
 */
import { readFileSync } from "node:fs";
import { box, combine, mapRegion, mover, rect, regionArea, ringArea, type Pt, type Region } from "../src/engine/geom.ts";
import { makePlan, type PlanPart, type RackPiece } from "../src/engine/plan.ts";
import { rng } from "../src/engine/nest.ts";

const root = new URL("../data/esicup/2d_irregular/gardeyn/", import.meta.url).pathname;
const held = process.argv[2] === "held", secs = +process.argv[3] || 20;
const shapes: Region[] = [];
for (let i = 0; i < 10; i++) if (held === (i % 2 === 1)) { // odd files are the held-out ones
  const d = JSON.parse(readFileSync(`${root}gardeyn${i}.json`, "utf8")); const its = (d.items as { shape: { data: Pt[] } }[]).map(q => q.shape.data).filter(Array.isArray), big = Math.max(...its.map(r => { const b = box(r); return Math.max(b.x1 - b.x0, b.y1 - b.y0); }));
  for (const r of its) { const b = box(r), k = 600 / big, p = r.map(q => [(q[0] - b.x0) * k, (q[1] - b.y0) * k] as Pt); if (Math.abs(ringArea(p)) > 900) shapes.push({ outer: p, holes: [] }); }
}
let tot = { ours: 0, alone: 0, tape: 0, on: 0, all: 0, on2: 0 };
for (let week = 0; week < 6; week++) {
  const r = rng((held ? 900 : 100) + week), W = 2438.4, H = 1219.2, price = 100, parts: PlanPart[] = [], rack: RackPiece[] = [];
  let n = 0; while (n < 60) { const g0 = shapes[(r() * shapes.length) | 0], b0 = box(g0.outer), k = 200 * Math.pow(4, r()) / Math.max(b0.x1, b0.y1), region = mapRegion(g0, q => [q[0] * k, q[1] * k]), qty = 1 + ((r() * 6) | 0); n += qty; parts.push({ id: `p${parts.length}`, name: `Part ${parts.length}`, material: "m", region, qty, grain: r() < 0.3 ? "along" : "none", flip: false }); }
  for (let i = 0; i < 16; i++) { // rectangles, L shapes, cut corners and pieces with a bite out
    const w = 250 + r() * 900, h = 200 + r() * 700; let g: Region = rect(w, h); const t = r();
    if (t > 0.35) { const a = w * (0.3 + r() * 0.4), b = h * (0.3 + r() * 0.4); const bite: Region = t < 0.65 ? mapRegion(rect(a + 1, b + 1), mover(0, w - a, h - b)) : t < 0.85 ? { outer: [[w - a, h + 1], [w + 1, h - b], [w + 1, h + 1]], holes: [] } : mapRegion({ outer: Array.from({ length: 24 }, (_, k) => [Math.cos(k * Math.PI / 12) * b * 0.6, Math.sin(k * Math.PI / 12) * b * 0.6] as Pt), holes: [] }, mover(0, w / 2, h)); g = combine("minus", [g], [bite])[0]; }
    rack.push({ id: `r${i}`, material: "m", region: g });
  }
  const base = { sheets: [{ id: "s", material: "m", width: W, height: H, price }], gap: 5, margin: 6, minWidth: 150, minArea: 60000 };
  const t0 = performance.now(), ours = makePlan({ ...base, parts, rack, ms: secs * 1000 }), dt = performance.now() - t0;
  // by tape measure: every part is its bounding box, every leftover the largest box inside it
  const boxed = parts.map(p => { const b = box(p.region.outer); return { ...p, region: rect(b.x1, b.y1) }; }), inner = rack.map(q => ({ ...q, region: insideBox(q.region) }));
  const tape = makePlan({ ...base, parts: boxed, rack: inner, ms: 1500 });
  const area = parts.reduce((s, p) => s + p.qty * regionArea(p.region), 0) / (W * H);
  console.log(`week ${week + 1}: ${n} parts (${area.toFixed(1)} sheets of metal), 16 leftovers | new sheets: ours ${ours.cost / price}, rack by tape ${tape.cost / price}, no rack ${ours.costWithoutRack! / price} | parts from the rack: ours ${ours.onRack}, tape ${tape.onRack} | ${(dt / 1000).toFixed(0)} s`);
  tot.ours += ours.cost / price; tot.alone += ours.costWithoutRack! / price; tot.tape += tape.cost / price; tot.on += ours.onRack; tot.on2 += tape.onRack; tot.all += n;
}
console.log(`total ${held ? "held out" : "design"}: new sheets ours ${tot.ours}, rack by tape ${tot.tape}, no rack ${tot.alone}; parts from the rack ${tot.on} and ${tot.on2} of ${tot.all}`);
function insideBox(g: Region): Region {
  const b = box(g.outer); let best = rect(1, 1), top = 0;
  const xs = Array.from({ length: 13 }, (_, i) => b.x0 + (b.x1 - b.x0) * i / 12), ys = Array.from({ length: 13 }, (_, i) => b.y0 + (b.y1 - b.y0) * i / 12);
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 13; j++) for (let k = 0; k < 12; k++) for (let l = k + 1; l < 13; l++) { const a = (xs[j] - xs[i]) * (ys[l] - ys[k]); if (a <= top) continue; const q: Region = mapRegion(rect(xs[j] - xs[i], ys[l] - ys[k]), mover(0, xs[i], ys[k])); if (combine("minus", [q], [g]).reduce((s, z) => s + regionArea(z), 0) < 1) { top = a; best = rect(xs[j] - xs[i], ys[l] - ys[k]); } }
  return best;
}
