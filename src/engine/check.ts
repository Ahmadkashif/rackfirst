/** The checker. It shares no code with the search: it measures the real outlines, not the search's stand-ins. */
import { box, combine, inRegion, mapRegion, mover, offset, regionArea, segDist2, type Region, type Ring } from "./geom.ts";

export interface CheckPart { name: string; region: Region; deg: number; mirror: boolean; x: number; y: number; allowed?: { deg: number; mirror: boolean }[] }
export interface CheckRules { gap: number; margin: number; bad?: Region[] }
/** mm: how deep two outlines may sink into each other before it counts. Far below what any cutter can hold. */
const SLACK = 0.02;

const rings = (g: Region): Ring[] => [g.outer, ...g.holes];
function near(a: Region, b: Region, stop: number): number {
  let m = Infinity;
  for (const r of rings(a)) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const p = r[j], q = r[i], lx = Math.min(p[0], q[0]) - stop, hx = Math.max(p[0], q[0]) + stop, ly = Math.min(p[1], q[1]) - stop, hy = Math.max(p[1], q[1]) + stop;
    for (const s of rings(b)) for (let k = 0, l = s.length - 1; k < s.length; l = k++) {
      const u = s[l], v = s[k];
      if ((u[0] < lx && v[0] < lx) || (u[0] > hx && v[0] > hx) || (u[1] < ly && v[1] < ly) || (u[1] > hy && v[1] > hy)) continue;
      m = Math.min(m, segDist2(p[0], p[1], u[0], u[1], v[0], v[1]), segDist2(q[0], q[1], u[0], u[1], v[0], v[1]), segDist2(u[0], u[1], p[0], p[1], q[0], q[1]), segDist2(v[0], v[1], p[0], p[1], q[0], q[1]));
    }
  }
  return Math.sqrt(m);
}

/** Everything that is wrong with a layout, in words. An empty list means that it can be cut. */
export function check(piece: Region, parts: CheckPart[], rules: CheckRules): string[] {
  const wrong: string[] = [], tol = SLACK;
  const put = parts.map(p => ({ p, g: mapRegion(p.region, mover(p.deg, p.x, p.y, p.mirror)) }));
  const core = put.map(q => offset([q.g], -SLACK / 2, "pointed")), core2 = put.map(q => offset([q.g], -SLACK, "pointed"));
  const boxes = put.map(q => box(q.g.outer));
  put.forEach(({ p, g }, i) => {
    if (p.allowed && !p.allowed.some(a => a.mirror === p.mirror && Math.abs(((a.deg - p.deg) % 360 + 540) % 360 - 180) < 1e-6)) wrong.push(`${p.name} is turned in a way that its grain rule doesn't allow`);
    const lost = combine("minus", core2[i], [piece]).reduce((s, r) => s + regionArea(r), 0);
    if (lost > 1e-3) wrong.push(`${p.name} leaves the piece`);
    else { const d = near(g, piece, rules.margin); if (d < rules.margin - tol) wrong.push(`${p.name} is ${d.toFixed(2)} mm from the edge, less than ${rules.margin}`); }
    for (const b of rules.bad ?? []) if (combine("both", core2[i], [b]).reduce((s, r) => s + regionArea(r), 0) > 1e-3) wrong.push(`${p.name} lies on a bad area`);
    for (let j = 0; j < i; j++) {
      const a = boxes[i], b = boxes[j], r = rules.gap;
      if (a.x0 > b.x1 + r || b.x0 > a.x1 + r || a.y0 > b.y1 + r || b.y0 > a.y1 + r) continue;
      const h = put[j], shared = combine("both", core[i], core[j]).reduce((s, q) => s + regionArea(q), 0);
      const inside = inRegion(g.outer[0][0], g.outer[0][1], h.g) || inRegion(h.g.outer[0][0], h.g.outer[0][1], g);
      if (shared > 1e-3 || (inside && shared > 0)) wrong.push(`${p.name} and ${h.p.name} overlap`);
      else if (r > 0) { const d = near(g, h.g, r); if (d < r - tol) wrong.push(`${p.name} and ${h.p.name} are ${d.toFixed(2)} mm apart, less than ${r}`); }
    }
  });
  return wrong;
}
