/** Plans a week: every open part against every matching piece on the rack, then new sheets for the rest. */
import { check } from "./check.ts";
import { fill, place, type Layout, type Spot, type Stock } from "./fill.ts";
import { leftovers, type Leftover } from "./leftover.ts";
import { rect, regionArea, type Region } from "./geom.ts";
import type { Turn } from "./nest.ts";

export type Grain = "none" | "along" | "across";
export interface PlanPart { id: string; name: string; material: string; region: Region; qty: number; grain: Grain; flip: boolean }
export interface RackPiece { id: string; material: string; region: Region; bad?: Region[] }
export interface SheetSize { id: string; material: string; width: number; height: number; price: number; }
export interface PlanInput {
  parts: PlanPart[]; rack: RackPiece[]; sheets: SheetSize[];
  gap: number; margin: number; minWidth: number; minArea: number;
  ms: number; seed?: number;
  /** layouts from an earlier plan that must stay as they are */
  kept?: Kept[];
}
export interface Kept { material: string; stock: string; parts: Spot[] }
export interface PlanLayout {
  material: string; source: "rack" | "sheet"; stock: string; parts: Spot[]; partsArea: number; share: number; leftovers: Leftover[]; kept: boolean;
}
export interface PlanGroup { material: string; layouts: PlanLayout[]; buy: { sheet: string; qty: number; price: number }[]; cost: number; costWithoutRack: number | null; sheetsWithoutRack: number | null }
export interface Plan {
  groups: PlanGroup[]; missing: { id: string; qty: number; why: "too big" | "no sheet"; }[];
  cost: number;
  /** the same parts, same method, from new sheet only. Null if some part can't come from new sheet. */
  costWithoutRack: number | null;
  onRack: number; total: number;
}
export interface Hooks { progress?: (p: { done: number; text: string }) => void; stop?: () => boolean }

/** The grain of a piece runs along x. A part's own grain line runs along its x as well. */
export function turnsFor(grain: Grain, flip: boolean): Turn[] {
  const deg = grain === "none" ? [0, 90, 180, 270, 45, 135, 225, 315] : grain === "along" ? [0, 180] : [90, 270];
  return deg.flatMap(d => (flip ? [{ deg: d, mirror: false }, { deg: d, mirror: true }] : [{ deg: d, mirror: false }]));
}

export class PlanFault extends Error {}

export function makePlan(input: PlanInput, hooks: Hooks = {}): Plan {
  const names = [...new Set(input.parts.filter(p => p.qty > 0).map(p => p.material))], groups: PlanGroup[] = [], missing: Plan["missing"] = [];
  const weight = (m: string) => 1 + input.parts.filter(p => p.material === m).reduce((s, p) => s + p.qty, 0), all = names.reduce((s, m) => s + weight(m), 0);
  let before = 0, onRack = 0;
  for (const m of names) {
    const all0 = input.parts.filter(p => p.material === m && p.qty > 0), fixed = (input.kept ?? []).filter(k => k.material === m), held = (id: string) => fixed.reduce((t, k) => t + k.parts.filter(p => p.id === id).length, 0);
    const mine = all0, byId = new Map(mine.map(p => [p.id, p])), sheets = input.sheets.filter(s => s.material === m), share = weight(m) / all;
    const rate = sheets.length ? Math.min(...sheets.map(s => s.price / (s.width * s.height))) : 0.0001;
    const rackAll = input.rack.filter(r => r.material === m), rack = rackAll.filter(r => !fixed.some(k => k.stock === r.id)), regions = new Map<string, { region: Region; bad?: Region[]; source: "rack" | "sheet" }>();
    for (const r of rackAll) regions.set(r.id, { region: r.region, bad: r.bad, source: "rack" });
    const stock: Stock[] = rack.map(r => { return { id: r.id, region: r.region, bad: r.bad, count: 1, cost: regionArea(r.region) * rate * 0.3, value: rate, leftover: true }; });
    const fresh: Stock[] = sheets.map(s => { const region = rect(s.width, s.height); regions.set(s.id, { region, source: "sheet" }); return { id: s.id, region, count: 500, cost: s.price || 0.01, value: rate }; });
    const parts = mine.map(p => ({ id: p.id, region: p.region, qty: p.qty, turns: turnsFor(p.grain, p.flip) }));
    const todo = parts.map(p => ({ ...p, qty: p.qty - held(p.id) })).filter(p => p.qty > 0);
    const base = { gap: input.gap, margin: input.margin, seed: input.seed ?? 1, stop: hooks.stop };
    const ms = input.ms * share, bought = (ls: Layout[]) => ls.filter(l => regions.get(l.stock)!.source === "sheet");
    const priceOf = (ls: Layout[]) => bought(ls).reduce((t, l) => t + sheets.find(s => s.id === l.stock)!.price, 0);
    const faults = (l: { stock: string; parts: Spot[] }) => {
      const s = regions.get(l.stock)!;
      return check(s.region, l.parts.map(p => { const q = byId.get(p.id)!; return { name: q.name, region: q.region, ...p, allowed: turnsFor(q.grain, q.flip) }; }), { gap: input.gap, margin: input.margin, bad: s.bad });
    };
    /** Every answer goes through the checker. A layout that fails is thrown away and made again from another start. */
    const checked = (...[p, s, o]: Parameters<typeof fill>) => {
      let wrong = "";
      for (let t = 0; t < 4; t++) {
        const r = fill(p, s, { ...o, seed: (o.seed ?? 1) + t * 7919, ms: t ? Math.min(o.ms, 4000) : o.ms });
        wrong = r.layouts.flatMap(faults)[0]; if (!wrong) return r;
      }
      throw new PlanFault(`A layout failed its own check: ${wrong}`);
    };
    const alone = fresh.length ? checked(parts, fresh, { ...base, ms: ms * (rackAll.length || fixed.length ? 0.4 : 1), progress: p => hooks.progress?.({ done: (before + share * p.done * 0.4), text: `${m}: new sheet only, for comparison` }) }) : null;
    let r = rackAll.length || fixed.length || !alone ? checked(todo, [...stock, ...fresh], { ...base, ms: ms * 0.6, progress: p => hooks.progress?.({ done: before + share * (0.4 + p.done * 0.6), text: `${m}: ${p.layouts} layouts so far` }) }) : alone;
    // the rack must never make the bill higher
    if (alone && r !== alone && !fixed.length && !alone.left.length && (r.left.length || priceOf(r.layouts) > priceOf(alone.layouts) + 1e-9)) r = alone;
    for (const l of r.left) missing.push({ id: l.id, qty: l.qty, why: fresh.length ? "too big" : "no sheet" });
    const areaOf = (ps: Spot[]) => ps.reduce((t, p) => t + regionArea(byId.get(p.id)!.region), 0);
    const every = [...fixed.map(k => ({ stock: k.stock, parts: k.parts, area: areaOf(k.parts), kept: true })), ...r.layouts.map(l => ({ ...l, kept: false }))];
    const layouts: PlanLayout[] = every.map(l => {
      const s = regions.get(l.stock)!, put = l.parts.map(p => place(byId.get(p.id)!.region, p));
      const wrong = l.kept ? faults(l) : [];
      if (wrong.length) throw new PlanFault(`A layout failed its own check: ${wrong[0]}`);
      if (s.source === "rack") onRack += l.parts.length;
      return { material: m, source: s.source, stock: l.stock, parts: l.parts, partsArea: l.area, share: l.area / regionArea(s.region), leftovers: leftovers(s.region, put, input, s.bad), kept: l.kept };
    });
    layouts.sort((a, b) => (a.source === b.source ? b.share - a.share : a.source === "rack" ? -1 : 1));
    const buy = sheets.map(s => ({ sheet: s.id, price: s.price, qty: layouts.filter(l => l.stock === s.id).length })).filter(b => b.qty);
    const ok = alone && !alone.left.length;
    groups.push({ material: m, layouts, buy, cost: buy.reduce((t, b) => t + b.qty * b.price, 0), costWithoutRack: ok ? priceOf(alone.layouts) : null, sheetsWithoutRack: ok ? alone.layouts.length : null });
    before += share;
  }
  hooks.progress?.({ done: 1, text: "Done" });
  return { groups, missing, cost: groups.reduce((t, g) => t + g.cost, 0), costWithoutRack: groups.every(g => g.costWithoutRack !== null) ? groups.reduce((t, g) => t + g.costWithoutRack!, 0) : null, onRack, total: input.parts.reduce((t, p) => t + p.qty, 0) };
}
