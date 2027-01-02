/** What is left of a piece after its parts are cut, and the cut that frees it. */
import { box, combine, offset, regionArea, type Pt, type Region } from "./geom.ts";

export interface Rules { gap: number; minWidth: number; minArea: number }
export interface Leftover {
  /** in the coordinates of the piece it comes from */
  region: Region;
  area: number;
  /** the cut to make, as one or two straight lines; empty for the drop from inside a part */
  cut: Pt[];
  from: "side" | "corner" | "inside a part";
}
type Found = Leftover & { useful: number };

/** The stretch of a line that runs over the piece, so that a cut never starts or ends in the air. */
function over(piece: Region, a: Pt, b: Pt): [Pt, Pt] {
  const dx = b[0] - a[0], dy = b[1] - a[1], at: number[] = [], o = piece.outer;
  for (let i = 0; i < o.length; i++) {
    const p = o[i], q = o[(i + 1) % o.length], ex = q[0] - p[0], ey = q[1] - p[1], d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue;
    const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / d, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / d;
    if (u > -1e-9 && u < 1 + 1e-9 && t > -1e-6 && t < 1 + 1e-6) at.push(t);
  }
  if (!at.length) return [a, b];
  const f = (t: number): Pt => [a[0] + dx * t, a[1] + dy * t];
  return [f(Math.min(...at)), f(Math.max(...at))];
}

/** The part of a shape that is at least `width` wide everywhere. */
export function wide(r: Region[], width: number): Region[] {
  const core = offset(r, -width / 2 + 0.01, "pointed");
  return core.length ? combine("both", offset(core, width / 2, "pointed"), r) : [];
}
/** The box around a piece without its arms and strips that are narrower than `width`. Null if it has none, or nothing else. */
export function withoutStrips(piece: Region, width: number): { w: number; h: number } | null {
  const use = biggest(wide([piece], width)); if (!use) return null;
  const a = box(piece.outer), b = box(use.outer), w = b.x1 - b.x0, h = b.y1 - b.y0;
  if (a.x1 - a.x0 - w <= 2 && a.y1 - a.y0 - h <= 2) return null;
  // the sharp tip of a triangle is narrow too, but it isn't a strip: a strip fills the box around it
  const inner: Region = { outer: [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]], holes: [] };
  return combine("minus", [piece], [inner]).some(r => { const c = box(r.outer), all = (c.x1 - c.x0) * (c.y1 - c.y0); return Math.max(c.x1 - c.x0, c.y1 - c.y0) > 2 && regionArea(r) > all * 0.7; }) ? { w, h } : null;
}
const biggest = (r: Region[]) => r.reduce<Region | null>((m, g) => (!m || regionArea(g) > regionArea(m) ? g : m), null);

/**
 * `parts` are the outlines as placed. Looks at straight cuts from all four sides and at two-line cuts around
 * a corner. A corner cut leaves an L, which is harder to use, so it must save a third more useful metal to be
 * chosen. Arms narrower than the shop keeps don't count as useful.
 */
export function leftovers(piece: Region, parts: Region[], rules: Rules, bad: Region[] = []): Leftover[] {
  if (!parts.length) return [];
  const b = box(piece.outer), all = parts.map(p => box(p.outer)), g = rules.gap;
  const x0 = Math.min(...all.map(q => q.x0)) - g, x1 = Math.max(...all.map(q => q.x1)) + g, y0 = Math.min(...all.map(q => q.y0)) - g, y1 = Math.max(...all.map(q => q.y1)) + g;
  const far = 10 + Math.max(b.x1 - b.x0, b.y1 - b.y0), out: Found[] = [];
  const zone = (a: number, c: number, d: number, e: number): Region => ({ outer: [[a, c], [d, c], [d, e], [a, e]], holes: [] });
  const good = (keep: Region[], cut: Pt[], from: Leftover["from"]): Found | null => {
    const free = combine("both", keep, [piece]), clean = bad.length ? combine("minus", free, bad) : free;
    const use = biggest(wide(clean, rules.minWidth)); if (!use) return null;
    const area = regionArea(use); if (area < rules.minArea) return null;
    // keep the true piece that comes off, not only its wide part, as long as it is one piece
    const whole = biggest(free.filter(f => combine("both", [f], [use]).length)); if (!whole) return null;
    return { region: whole, area: regionArea(whole), useful: area, from,
      cut: cut.length === 2 ? over(piece, cut[0], cut[1]) : cut.length === 3 ? [over(piece, cut[0], cut[1])[0], cut[1], over(piece, cut[1], cut[2])[1]] : cut };
  };
  const L = b.x0 - far, R = b.x1 + far, B = b.y0 - far, T = b.y1 + far;
  const straight = [
    good([zone(x1, B, R, T)], [[x1, b.y0], [x1, b.y1]], "side"), good([zone(L, B, x0, T)], [[x0, b.y0], [x0, b.y1]], "side"),
    good([zone(L, y1, R, T)], [[b.x0, y1], [b.x1, y1]], "side"), good([zone(L, B, R, y0)], [[b.x0, y0], [b.x1, y0]], "side"),
  ].filter(q => q !== null).sort((p, q) => q.useful - p.useful);
  const corner = [
    good(combine("minus", [zone(L, B, R, T)], [zone(L, B, x1, y1)]), [[x1, b.y0], [x1, y1], [b.x0, y1]], "corner"),
    good(combine("minus", [zone(L, B, R, T)], [zone(L, y0, x1, T)]), [[x1, b.y1], [x1, y0], [b.x0, y0]], "corner"),
    good(combine("minus", [zone(L, B, R, T)], [zone(x0, B, R, y1)]), [[x0, b.y0], [x0, y1], [b.x1, y1]], "corner"),
    good(combine("minus", [zone(L, B, R, T)], [zone(x0, y0, R, T)]), [[x0, b.y1], [x0, y0], [b.x1, y0]], "corner"),
  ].filter(q => q !== null).sort((p, q) => q.useful - p.useful);
  const s = straight[0], c = corner[0];
  const first = c && (!s || c.useful > s.useful * 1.33) ? c : s;
  if (first) out.push(first);
  // big cut-outs inside parts fall out as usable pieces, if no other part was put in them
  for (const p of parts) for (const h of p.holes) {
    const drop = offset([{ outer: h, holes: [] }], -g, "pointed")[0]; if (!drop) continue;
    if (parts.some(q => q !== p && combine("both", [q], [drop]).length)) continue;
    const l = good([drop], [], "inside a part"); if (l) out.push(l);
  }
  return out.map(({ useful: _, ...l }) => l);
}
