/** Reads part outlines from DXF files, and writes layouts as DXF (R12, which nearly every cutting program opens). */
import { group, flatten, type Contour, type Drawing, type Node } from "./contour.ts";
import { box, ringArea, type Pt, type Region } from "./geom.ts";

export interface DxfResult {
  parts: Drawing[];
  /** mm for one unit of the file */
  scale: number;
  units: string;
  unitsKnown: boolean;
  layers: { name: string; used: boolean; shapes: number }[];
  notes: string[];
}
export class DxfError extends Error {}

type Tag = [number, string];
interface Ent { type: string; tags: Tag[]; kids?: Ent[] }
interface Path { nodes: Node[]; closed: boolean; layer: string }
type M = [number, number, number, number, number, number]; // a c e / b d f

const UNITS: Record<number, [string, number]> = { 1: ["inches", 25.4], 2: ["feet", 304.8], 4: ["millimetres", 1], 5: ["centimetres", 10], 6: ["metres", 1000], 9: ["thousandths of an inch", 0.0254] };
const SKIP_LAYER = /bend|dim|text|anno|cent(er|re)|hidden|defpoints|title|border|frame|construct|sketch/i;
const SKIP_LINE = /cent(er|re)|hidden|phantom|dash/i;
const IGNORE: Record<string, string> = { TEXT: "text", MTEXT: "text", DIMENSION: "dimensions", LEADER: "leaders", MULTILEADER: "leaders", HATCH: "hatching", POINT: "points", ATTDEF: "text", ATTRIB: "text", IMAGE: "pictures", VIEWPORT: "viewports", "3DFACE": "3D faces", "3DSOLID": "3D solids", BODY: "3D solids", REGION: "regions", SOLID: "filled shapes", TRACE: "filled shapes", WIPEOUT: "masks" };

const num = (e: Ent, c: number, d = 0) => { const t = e.tags.find(t => t[0] === c); const v = t ? parseFloat(t[1]) : d; return Number.isFinite(v) ? v : d; };
const str = (e: Ent, c: number, d = "") => e.tags.find(t => t[0] === c)?.[1].trim() ?? d;
const all = (e: Ent, c: number) => e.tags.filter(t => t[0] === c).map(t => parseFloat(t[1]));
const mul = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (m: M, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function read(text: string): { ents: Ent[]; blocks: Map<string, { ents: Ent[]; x: number; y: number }>; units: number; measure: number; hiddenLayers: Set<string>; layerLine: Map<string, string> } {
  if (text.startsWith("AutoCAD Binary DXF")) throw new DxfError("This is a binary DXF. Save it as an ASCII (text) DXF and try again.");
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/), tags: Tag[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const c = parseInt(lines[i], 10);
    if (Number.isNaN(c)) { if (!lines[i].trim() && i + 2 >= lines.length) break; throw new DxfError(`This is not a DXF file that can be read (line ${i + 1}).`); }
    if (c === 0 && lines[i + 1].trim() === "EOF") break; // some programs leave rubbish after the end
    tags.push([c, lines[i + 1]]);
  }
  if (!tags.some(t => t[0] === 0 && t[1].trim() === "SECTION")) throw new DxfError("This is not a DXF file: it has no sections.");
  if (!tags.some((t, i) => t[1].trim() === "ENTITIES" && tags[i - 1]?.[1].trim() === "SECTION")) throw new DxfError("This DXF file is cut short or has no drawing in it.");
  const ents: Ent[] = [], blocks = new Map<string, { ents: Ent[]; x: number; y: number }>(), hiddenLayers = new Set<string>(), layerLine = new Map<string, string>();
  let units = 0, measure = -1, section = "", list: Ent[] | null = null, cur: Ent | null = null, block: { ents: Ent[]; x: number; y: number } | null = null, poly: Ent | null = null;
  for (let i = 0; i < tags.length; i++) {
    const [c, v0] = tags[i], v = v0.trim();
    if (c === 0) {
      cur = null;
      if (v === "SECTION") { section = tags[i + 1]?.[1].trim() ?? ""; list = section === "ENTITIES" ? ents : null; continue; }
      if (v === "ENDSEC") { section = ""; list = null; continue; }
      if (section === "BLOCKS" && v === "BLOCK") {
        const e: Ent = { type: v, tags: [] };
        for (let k = i + 1; k < tags.length && tags[k][0] !== 0; k++) e.tags.push(tags[k]);
        block = { ents: [], x: num(e, 10), y: num(e, 20) }; blocks.set(str(e, 2), block); list = block.ents; continue;
      }
      if (v === "ENDBLK") { list = null; block = null; continue; }
      if (section === "TABLES" && v === "LAYER") {
        const e: Ent = { type: v, tags: [] };
        for (let k = i + 1; k < tags.length && tags[k][0] !== 0; k++) e.tags.push(tags[k]);
        if (num(e, 62, 7) < 0 || num(e, 70) & 1) hiddenLayers.add(str(e, 2));
        layerLine.set(str(e, 2), str(e, 6)); continue;
      }
      if (!list) continue;
      if (v === "SEQEND") { poly = null; continue; }
      cur = { type: v, tags: [] };
      if (v === "VERTEX" && poly) poly.kids!.push(cur); else { list.push(cur); poly = v === "POLYLINE" ? cur : null; if (poly) cur.kids = []; }
    } else if (cur) cur.tags.push([c, v0]);
    else if (section === "HEADER" && c === 9) {
      if (v === "$INSUNITS") units = parseInt(tags[i + 1]?.[1] ?? "0", 10) || 0;
      if (v === "$MEASUREMENT") measure = parseInt(tags[i + 1]?.[1] ?? "-1", 10);
    }
  }
  return { ents, blocks, units, measure, hiddenLayers, layerLine };
}

/** An arc as nodes with bulges, in pieces of at most a half turn. Angles in radians, sweep signed. */
function arc(cx: number, cy: number, r: number, a0: number, sweep: number): Node[] {
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / Math.PI - 1e-9)), b = Math.tan(sweep / n / 4), out: Node[] = [];
  for (let k = 0; k <= n; k++) out.push([cx + r * Math.cos(a0 + sweep * k / n), cy + r * Math.sin(a0 + sweep * k / n), k < n ? b : 0]);
  return out;
}

/** A curve given by a function, as short straight edges that stay within tol. */
function trace(f: (t: number) => Pt, t0: number, t1: number, tol: number, start = 8): Node[] {
  const out: Node[] = [];
  const go = (a: number, pa: Pt, b: number, pb: Pt, d: number) => {
    const bent = [0.25, 0.5, 0.75].some(k => { const p = f(a + (b - a) * k), dx = pb[0] - pa[0], dy = pb[1] - pa[1], l = Math.hypot(dx, dy); return (l > 1e-12 ? Math.abs((p[0] - pa[0]) * dy - (p[1] - pa[1]) * dx) / l : Math.hypot(p[0] - pa[0], p[1] - pa[1])) > tol; });
    if (bent && d < 14) { const m = (a + b) / 2, pm = f(m); go(a, pa, m, pm, d + 1); go(m, pm, b, pb, d + 1); } else out.push([pb[0], pb[1], 0]);
  };
  let p = f(t0); out.push([p[0], p[1], 0]);
  for (let k = 0; k < start; k++) { const a = t0 + (t1 - t0) * k / start, b = t0 + (t1 - t0) * (k + 1) / start, q = f(b); go(a, p, b, q, 0); p = q; }
  return out;
}

function spline(e: Ent, tol: number): { nodes: Node[]; closed: boolean } | null {
  const deg = num(e, 71, 3), U = all(e, 40), xs = all(e, 10), ys = all(e, 20), n = Math.min(xs.length, ys.length), closed = (num(e, 70) & 1) === 1;
  let W = all(e, 41);
  if (n < 2 || U.length < n + deg + 1) {
    const fx = all(e, 11), fy = all(e, 21); // only the points it goes through
    return fx.length > 1 ? { nodes: fx.map((x, i) => [x, fy[i], 0] as Node), closed } : null;
  }
  if (W.length !== n) W = new Array(n).fill(1);
  const f = (t: number): Pt => {
    let k = deg; while (k < n - 1 && t >= U[k + 1]) k++;
    const d: number[][] = [];
    for (let j = 0; j <= deg; j++) { const i = j + k - deg; d.push([xs[i] * W[i], ys[i] * W[i], W[i]]); }
    for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const i = j + k - deg, den = U[i + deg - r + 1] - U[i], a = den ? (t - U[i]) / den : 0; d[j] = d[j].map((v, q) => (1 - a) * d[j - 1][q] + a * v); }
    return [d[deg][0] / d[deg][2], d[deg][1] / d[deg][2]];
  };
  const spans = [...new Set(U.slice(deg, n + 1))], nodes: Node[] = [];
  for (let i = 0; i + 1 < spans.length; i++) { const p = trace(f, spans[i], spans[i + 1] - (i + 2 === spans.length ? 0 : 1e-12), tol, 4); nodes.push(...(i ? p.slice(1) : p)); }
  return { nodes, closed };
}

const same = (a: Node, b: Node, tol: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
const flip = (p: Node[]): Node[] => { const q = [...p].reverse(); return q.map((n, i) => [n[0], n[1], i + 1 < q.length ? -q[i + 1][2] : 0]); };

export interface DxfOptions { scale?: number; skipLayers?: string[]; useLayers?: string[] }

export function readDxf(text: string, opt: DxfOptions = {}): DxfResult {
  const file = read(text), notes: string[] = [], ignored = new Map<string, number>();
  const known = UNITS[file.units];
  const unit = known ?? (file.measure === 0 ? ["inches (guessed)", 25.4] : ["millimetres (guessed)", 1]) as [string, number];
  const scale = opt.scale ?? unit[1], tol = 0.01 / scale, paths: Path[] = [];
  let steps = 0;
  const walk = (list: Ent[], m: M, layer0: string, depth: number) => {
    for (const e of list) {
      if (++steps > 400_000) throw new DxfError("This drawing is too large to read.");
      const name = str(e, 8, "0"), layer = name === "0" && layer0 ? layer0 : name;
      if (num(e, 67) === 1 || num(e, 60) === 1) continue; // paper space, or hidden
      const ltype = str(e, 6) || file.layerLine.get(layer) || "";
      const own: M = num(e, 230, 1) < 0 ? mul(m, [-1, 0, 0, 1, 0, 0]) : m; // drawn from behind
      const turned = own[0] * own[3] - own[1] * own[2] < 0, sx = Math.hypot(own[0], own[1]), sy = Math.hypot(own[2], own[3]);
      const even = Math.abs(sx - sy) < 1e-6 * Math.max(sx, sy) && Math.abs(own[0] * own[2] + own[1] * own[3]) < 1e-6 * sx * sy;
      const add = (nodes: Node[], closed: boolean, own2 = own) => {
        if (nodes.length < 2) return;
        let list2 = nodes;
        if (!even && nodes.some(n => n[2])) { const r = flatten(closed ? nodes : nodes.concat([[nodes[0][0], nodes[0][1], 0]]), tol); list2 = (closed ? r : r.slice(0, -1)).map(p => [p[0], p[1], 0]); }
        const out = list2.map(([x, y, b]) => { const p = at(own2, x, y); return [p[0], p[1], turned ? -b : b] as Node; });
        const tagLayer = SKIP_LINE.test(ltype) && !opt.useLayers?.includes(layer) ? `${layer} (${ltype.toLowerCase()} lines)` : layer;
        paths.push({ nodes: out, closed, layer: tagLayer });
      };
      switch (e.type) {
        case "LINE": add([[num(e, 10), num(e, 20), 0], [num(e, 11), num(e, 21), 0]], false, m); break; // lines are always in world coordinates
        case "CIRCLE": { const r = num(e, 40); if (r > 0) add(arc(num(e, 10), num(e, 20), r, 0, 2 * Math.PI).slice(0, -1), true); break; }
        case "ARC": {
          const a = num(e, 50) * Math.PI / 180; let s = num(e, 51) * Math.PI / 180 - a; while (s <= 1e-12) s += 2 * Math.PI; while (s > 2 * Math.PI + 1e-9) s -= 2 * Math.PI;
          if (num(e, 40) > 0) add(arc(num(e, 10), num(e, 20), num(e, 40), a, s), false); break;
        }
        case "ELLIPSE": {
          const cx = num(e, 10), cy = num(e, 20), ux = num(e, 11), uy = num(e, 21), q = num(e, 40, 1) * (num(e, 230, 1) < 0 ? -1 : 1), a = num(e, 41), b = num(e, 42, 2 * Math.PI);
          let s = b - a; while (s <= 1e-12) s += 2 * Math.PI;
          const nodes = trace(t => [cx + ux * Math.cos(t) - uy * q * Math.sin(t), cy + uy * Math.cos(t) + ux * q * Math.sin(t)], a, a + s, tol);
          const full = Math.abs(s - 2 * Math.PI) < 1e-6;
          add2(nodes, full, m, layer, ltype); break;
        }
        case "SPLINE": { const s = spline(e, tol); if (s) add2(s.nodes, false, m, layer, ltype); else notes.push("A spline without points was left out."); break; }
        case "LWPOLYLINE": {
          const nodes: Node[] = [];
          for (const [c, v] of e.tags) { if (c === 10) nodes.push([parseFloat(v), 0, 0]); else if (nodes.length && c === 20) nodes[nodes.length - 1][1] = parseFloat(v); else if (nodes.length && c === 42) nodes[nodes.length - 1][2] = parseFloat(v) || 0; }
          const closed = (num(e, 70) & 1) === 1; if (!closed && nodes.length) nodes[nodes.length - 1][2] = 0;
          add(nodes, closed); break;
        }
        case "POLYLINE": {
          if (num(e, 70) & (16 | 64)) { ignored.set("3D meshes", (ignored.get("3D meshes") ?? 0) + 1); break; }
          const nodes: Node[] = (e.kids ?? []).filter(k => !(num(k, 70) & 16)).map(k => [num(k, 10), num(k, 20), num(k, 42)]);
          const closed = (num(e, 70) & 1) === 1; if (!closed && nodes.length) nodes[nodes.length - 1][2] = 0;
          add(nodes, closed); break;
        }
        case "INSERT": {
          const b = file.blocks.get(str(e, 2)); if (!b) break;
          if (depth > 12) { notes.push("Blocks are nested too deeply; some were left out."); break; }
          const a = num(e, 50) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), fx = num(e, 41, 1) || 1, fy = num(e, 42, 1) || 1;
          const cols = Math.min(500, Math.max(1, num(e, 70, 1))), rows = Math.min(500, Math.max(1, num(e, 71, 1)));
          for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
            const ox = i * num(e, 44), oy = j * num(e, 45);
            const t: M = [c * fx, s * fx, -s * fy, c * fy, num(e, 10) + c * ox - s * oy, num(e, 20) + s * ox + c * oy];
            walk(b.ents, mul(mul(own, t), [1, 0, 0, 1, -b.x, -b.y]), layer, depth + 1);
          }
          break;
        }
        default: { const k = IGNORE[e.type] ?? e.type.toLowerCase(); ignored.set(k, (ignored.get(k) ?? 0) + 1); }
      }
    }
  };
  const add2 = (nodes: Node[], closed: boolean, m: M, layer: string, ltype: string) => {
    let p = nodes.map(([x, y]) => { const q = at(m, x, y); return [q[0], q[1], 0] as Node; });
    if (closed || p.length > 2 && same(p[0], p[p.length - 1], tol)) { p = p.slice(0, -1); closed = true; }
    paths.push({ nodes: p, closed, layer: SKIP_LINE.test(ltype) && !opt.useLayers?.includes(layer) ? `${layer} (${ltype.toLowerCase()} lines)` : layer });
  };
  walk(file.ents, [scale, 0, 0, scale, 0, 0], "", 0);

  const seen = new Map<string, { name: string; used: boolean; shapes: number }>();
  for (const p of paths) {
    let l = seen.get(p.layer);
    if (!l) seen.set(p.layer, l = { name: p.layer, used: opt.useLayers ? opt.useLayers.includes(p.layer) : !(opt.skipLayers?.includes(p.layer) || SKIP_LAYER.test(p.layer) || SKIP_LINE.test(p.layer) || file.hiddenLayers.has(p.layer)), shapes: 0 });
    l.shapes++;
  }
  // if the usual layers leave nothing, use them all
  if (!opt.useLayers && paths.length && ![...seen.values()].some(l => l.used)) for (const l of seen.values()) l.used = true;
  const used = paths.filter(p => seen.get(p.layer)!.used);
  const { closed, open, gap } = join(used);
  if (gap > 0.05) notes.push(`Closed gaps of up to ${gap.toFixed(2)} mm between line ends.`);
  if (open.length) notes.push(`${open.length} line${open.length > 1 ? "s" : ""} did not close and ${open.length > 1 ? "were" : "was"} left out. First one starts at ${(open[0][0][0] / scale).toFixed(2)}, ${(open[0][0][1] / scale).toFixed(2)}.`);
  for (const [k, n] of ignored) if (k !== "points") notes.push(`Left out ${n} ${k}.`);
  if (!known && !opt.scale) notes.push(`The file doesn't state its units. Read as ${unit[0].replace(" (guessed)", "")}.`);
  const parts = group(closed);
  return { parts, scale, units: known && !opt.scale ? known[0] : unit[0], unitsKnown: !!known, layers: [...seen.values()], notes };
}

/** Chain loose lines and arcs into closed outlines. */
function join(paths: Path[]): { closed: Contour[]; open: Node[][]; gap: number } {
  const closed: Contour[] = [], loose: Node[][] = [], prints = new Set<string>(); let gap = 0;
  const print = (p: Node[]) => { const k = (n: Node) => `${Math.round(n[0] * 50)},${Math.round(n[1] * 50)}`; return [...p.map(k)].sort().join(";") + "|" + Math.round(Math.abs(p.reduce((s, n) => s + Math.abs(n[2]), 0)) * 100); };
  for (const p of paths) {
    const nodes = p.nodes.filter((n, i) => i + 1 >= p.nodes.length || !same(n, p.nodes[i + 1], 1e-6) || n[2]);
    if (nodes.length < 2) continue;
    const id = print(nodes); if (prints.has(id)) continue; prints.add(id); // drawn twice
    if (p.closed) closed.push(same(nodes[0], nodes[nodes.length - 1], 1e-6) && nodes.length > 2 ? nodes.slice(0, -1) : nodes);
    else if (nodes.length > 2 && same(nodes[0], nodes[nodes.length - 1], 0.02)) closed.push(nodes.slice(0, -1));
    else loose.push(nodes);
  }
  let left = loose;
  for (const tol of [0.02, 0.2, 0.6]) {
    const cell = Math.max(tol, 1e-3) * 2, grid = new Map<string, number[]>(), used = new Uint8Array(left.length), next: Node[][] = [];
    const key = (n: Node, i = 0, j = 0) => `${Math.floor(n[0] / cell) + i},${Math.floor(n[1] / cell) + j}`;
    left.forEach((p, i) => { for (const n of [p[0], p[p.length - 1]]) { const k = key(n); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); } });
    const find = (n: Node): { i: number; back: boolean; d: number } | null => {
      let best: { i: number; back: boolean; d: number } | null = null;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of grid.get(key(n, a, b)) ?? []) {
        if (used[i]) continue;
        const p = left[i];
        for (const back of [false, true]) { const q = back ? p[p.length - 1] : p[0], d = Math.hypot(q[0] - n[0], q[1] - n[1]); if (d <= tol && (!best || d < best.d)) best = { i, back, d }; }
      }
      return best;
    };
    for (let s = 0; s < left.length; s++) {
      if (used[s]) continue;
      used[s] = 1; let chain = left[s];
      const isClosed = () => chain.length > 2 && same(chain[0], chain[chain.length - 1], tol);
      for (let side = 0; side < 2 && !isClosed(); side++) {
        for (let f; !isClosed() && (f = find(chain[chain.length - 1]));) {
          used[f.i] = 1; gap = Math.max(gap, f.d);
          const p = f.back ? flip(left[f.i]) : left[f.i];
          chain = [...chain.slice(0, -1), [chain[chain.length - 1][0], chain[chain.length - 1][1], p[0][2]], ...p.slice(1)];
        }
        if (!isClosed()) chain = flip(chain);
      }
      if (isClosed()) { gap = Math.max(gap, Math.hypot(chain[0][0] - chain[chain.length - 1][0], chain[0][1] - chain[chain.length - 1][1])); closed.push(chain.slice(0, -1)); } else next.push(chain);
    }
    left = next;
  }
  return { closed, open: left, gap };
}

export interface DxfLayer { name: string; color: number }
/** Writes outlines, one polyline or circle each. `unit` is mm for one unit of the file. */
export function writeDxf(shapes: { layer: string; contour: Contour; closed?: boolean }[], texts: { layer: string; x: number; y: number; size: number; text: string }[], layers: DxfLayer[], unit = 1): string {
  const o: (string | number)[] = [], n = (v: number) => (v / unit).toFixed(6).replace(/\.?0+$/, "") || "0";
  let x0 = 0, y0 = 0, x1 = 1, y1 = 1;
  for (const s of shapes) { const b = box(flatten(s.contour, 0.5)); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }
  o.push(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, unit === 25.4 ? 1 : 4, 9, "$MEASUREMENT", 70, unit === 25.4 ? 0 : 1, 9, "$EXTMIN", 10, n(x0), 20, n(y0), 9, "$EXTMAX", 10, n(x1), 20, n(y1), 0, "ENDSEC");
  o.push(0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LTYPE", 70, 1, 0, "LTYPE", 2, "CONTINUOUS", 70, 0, 3, "Solid line", 72, 65, 73, 0, 40, 0, 0, "ENDTAB", 0, "TABLE", 2, "LAYER", 70, layers.length);
  for (const l of layers) o.push(0, "LAYER", 2, l.name, 70, 0, 62, l.color, 6, "CONTINUOUS");
  o.push(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  for (const { layer, contour: c, closed = true } of shapes) {
    if (closed && c.length === 2 && Math.abs(Math.abs(c[0][2]) - 1) < 1e-9 && Math.abs(c[0][2] - c[1][2]) < 1e-9) { o.push(0, "CIRCLE", 8, layer, 10, n((c[0][0] + c[1][0]) / 2), 20, n((c[0][1] + c[1][1]) / 2), 30, 0, 40, n(Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]) / 2)); continue; }
    o.push(0, "POLYLINE", 8, layer, 66, 1, 10, 0, 20, 0, 30, 0, 70, closed ? 1 : 0);
    for (const [x, y, b] of c) { o.push(0, "VERTEX", 8, layer, 10, n(x), 20, n(y), 30, 0); if (b) o.push(42, b.toFixed(9)); }
    o.push(0, "SEQEND", 8, layer);
  }
  for (const t of texts) o.push(0, "TEXT", 8, t.layer, 10, n(t.x), 20, n(t.y), 30, 0, 40, n(t.size), 1, t.text.replace(/[^\x20-\x7e]/g, "?"));
  o.push(0, "ENDSEC", 0, "EOF");
  return o.join("\r\n") + "\r\n";
}

export { ringArea, type Region };
