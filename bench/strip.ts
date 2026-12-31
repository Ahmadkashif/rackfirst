/** Public nesting sets: how much of the used strip becomes parts? node bench/strip.ts <seconds> <seeds> [names] */
import { readFileSync, readdirSync } from "node:fs";
import { rect, ringArea, type Ring, type Region } from "../src/engine/geom.ts";
import { check } from "../src/engine/check.ts";
import { Board, clock, makeArea, makeKind, rng, squeeze, type Kind } from "../src/engine/nest.ts";

const dir = new URL("../data/esicup/2d_irregular/", import.meta.url).pathname;
export function readXml(file: string): { width: number; lot: { ring: Ring; n: number; deg: number[] }[] } {
  const x = readFileSync(file, "utf8"), polys = new Map<string, Ring>();
  for (const m of x.matchAll(/<polygon id="([^"]+)"[^>]*>([\s\S]*?)<\/polygon>/g)) {
    const seg = [...m[2].matchAll(/<segment n="(\d+)" x0="([^"]+)" x1="([^"]+)" y0="([^"]+)" y1="([^"]+)"/g)].sort((a, b) => +a[1] - +b[1]);
    polys.set(m[1], seg.map(s => [+s[2], +s[4]]));
  }
  const pieces = (t: string) => [...t.matchAll(/<piece id="[^"]+" quantity="(\d+)">([\s\S]*?)<\/piece>/g)].map(m => ({ n: +m[1], ring: polys.get(/idPolygon="([^"]+)"/.exec(m[2])![1])!, deg: [...m[2].matchAll(/enumeration angle="([^"]+)"/g)].map(a => +a[1]) }));
  const board = pieces(x.split("<boards>")[1].split("</boards>")[0])[0];
  const ys = board.ring.map(p => p[1]);
  return { width: Math.max(...ys) - Math.min(...ys), lot: pieces(x.split("<lot>")[1].split("</lot>")[0]) };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const secs = +process.argv[2] || 10, seeds = +process.argv[3] || 1, only = process.argv[4]?.split(",");
  for (const name of only ?? ["albano", "dagli", "fu", "jakobs1", "jakobs2", "mao", "marques", "shirts", "swim", "trousers"]) {
    const d = name.replace(/\d$/, ""), f = readdirSync(dir + d).find(f => f.toLowerCase() === name + ".xml")!;
    const { width, lot } = readXml(`${dir}${d}/${f}`), got: number[] = [];
    const k = 1000 / width; // same scale for all
    for (let seed = 1; seed <= seeds; seed++) {
      const kinds: Kind[] = []; let area = 0;
      lot.forEach((p, i) => { const g: Region = { outer: p.ring.map(q => [q[0] * k, q[1] * k]), holes: [] }; const kind = makeKind(String(i), g, (p.deg.length ? p.deg : [0]).map(deg => ({ deg, mirror: false }))); for (let q = 0; q < p.n; q++) kinds.push(kind); area += Math.abs(ringArea(g.outer)) * p.n; });
      kinds.sort((a, b) => b.area - a.area);
      const long = 4 * area / 1000 + 4 * Math.max(...kinds.map(q => q.reach)), b = new Board(makeArea(rect(long, 1000)), [], rng(seed)), t = clock(secs * 1000);
      for (const kind of kinds) { const p = b.drop(kind, 400); if (!p) throw new Error("no room"); b.items.push(p); }
      const first = area / 1000 / b.reach(), len = squeeze(b, l => makeArea(rect(l, 1000)), t);
      const real = lot.map(p => ({ outer: p.ring.map(q => [q[0] * k, q[1] * k]), holes: [] }) as Region);
      const parts = b.items.map((p, i) => { const s = p.kind.turns[p.turn]; return { name: p.kind.key + "#" + i, region: real[+p.kind.key], deg: s.turn.deg, mirror: false, x: p.x + s.ox, y: p.y + s.oy }; });
      const wrong = check(rect(len, 1000), parts, { gap: 0, margin: 0 });
      if (wrong.length) { console.log("   WRONG", name, wrong.slice(0, 4)); continue; }
      got.push(area / 1000 / len);
      if (seeds === 1) process.stdout.write(`   first ${(100 * first).toFixed(1)}`);
    }
    got.sort((a, b) => a - b);
    console.log(name.padEnd(10), kindsCount(lot), "parts", got.map(v => (100 * v).toFixed(1)).join(" "), "median", (100 * got[got.length >> 1]).toFixed(1));
  }
}
function kindsCount(l: { n: number }[]) { return String(l.reduce((s, p) => s + p.n, 0)).padStart(3); }
