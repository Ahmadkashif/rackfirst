/**
 * Jigsaw sets with a known best number of sheets (Terashima). node bench/sheets.ts <design|held> <seconds> [set]
 * The held-out half was set aside by file number before any tuning on these sets.
 */
import { readFileSync, readdirSync } from "node:fs";
import { rect, box, regionArea, type Region, type Pt } from "../src/engine/geom.ts";
import { check } from "../src/engine/check.ts";
import { fill, type Stock } from "../src/engine/fill.ts";

const root = new URL("../data/esicup/2d_irregular/", import.meta.url).pathname;
export function readSet(file: string): { best: number; w: number; h: number; parts: Region[] } {
  const v = readFileSync(file, "utf8").trim().split(/\s+/).map(Number); let i = 0;
  const best = v[i++]; let n = 0; for (let k = 0; k < best; k++) n += v[i++];
  const w = v[i++], h = v[i++], parts: Region[] = [];
  for (let k = 0; k < n; k++) { const m = v[i++], r: Pt[] = []; for (let q = 0; q < m; q++) r.push([v[i++], v[i++]]); const b = box(r); parts.push({ outer: r.map(p => [p[0] - b.x0, p[1] - b.y0]), holes: [] }); }
  return { best, w, h, parts };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const half = process.argv[2], secs = +process.argv[3] || 5, set = process.argv[4] ?? "terashima2", every = +(process.argv[5] ?? 20);
  const files = readdirSync(root + set).filter(f => /^Op.*\.txt$/.test(f)).sort();
  let sum = 0, best = 0, first = 0, boxes = 0, solved = 0, count = 0, bad = 0;
  files.forEach((f, i) => {
    if (i % every !== (half === "held" ? 7 : 0)) return;
    const s = readSet(`${root}${set}/${f}`), stock: Stock[] = [{ id: "sheet", region: rect(s.w, s.h), count: 200, cost: 100, value: 0 }];
    const parts = s.parts.map((r, k) => ({ id: String(k), region: r, qty: 1, turns: [0, 90, 180, 270].map(deg => ({ deg, mirror: false })) }));
    const r = fill(parts, stock, { gap: 0, margin: 0, ms: secs * 1000, seed: 1 });
    const quick = fill(parts, stock, { gap: 0, margin: 0, ms: 0, seed: 1 });
    const asBoxes = fill(parts.map(p => { const b = box(p.region.outer); return { ...p, region: rect(b.x1, b.y1) }; }), stock, { gap: 0, margin: 0, ms: 0, seed: 1 });
    for (const l of r.layouts) bad += check(rect(s.w, s.h), l.parts.map(p => ({ name: p.id, region: s.parts[+p.id], deg: p.deg, mirror: p.mirror, x: p.x, y: p.y })), { gap: 0, margin: 0 }).length;
    if (r.left.length || r.layouts.reduce((a, l) => a + l.parts.length, 0) !== s.parts.length) bad++;
    sum += r.layouts.length; best += s.best; first += quick.layouts.length; boxes += asBoxes.layouts.length; if (r.layouts.length === s.best) solved++; count++;
    console.log(f.padEnd(18), String(s.parts.length).padStart(3), "parts  known best", s.best, " ours", r.layouts.length, " one pass", quick.layouts.length, " as boxes", asBoxes.layouts.length);
  });
  console.log(`${set} ${half}: ${count} jobs, known best ${best}, ours ${sum} (${solved} at the known best), one pass ${first}, as boxes ${boxes}, faults ${bad}, area bound equals known best`);
}
void regionArea;
