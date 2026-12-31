/**
 * Puts a list of parts on a rack of leftovers and new sheets, for the least money.
 * First pass: biggest parts first, each on the smallest leftover that takes it, then on new sheets.
 * Then, until time is up: try to empty sheets, use smaller ones, and pull the last ones together.
 */
import { box, mapRegion, mover, offset, regionArea, simpler, combine, type Region } from "./geom.ts";
import { Board, clock, makeArea, makeKind, rng, squeeze, type Area, type Kind, type Placed, type Turn } from "./nest.ts";

export interface Stock {
  id: string; region: Region;
  /** how many of them there are */
  count: number;
  /** what using one costs: the price of a new sheet, or a small charge for a leftover */
  cost: number;
  /** worth of one square mm that stays usable */
  value: number;
  /** areas that can't be used */
  bad?: Region[];
  /** an old piece from the rack, to use before new sheets */
  leftover?: boolean;
  /** its edges are already cut clean, so a different edge margin can apply */
  margin?: number;
}
export interface Part { id: string; region: Region; qty: number; turns: Turn[]; mustUse?: string }
export interface Spot { id: string; deg: number; mirror: boolean; x: number; y: number }
export interface Layout { stock: string; parts: Spot[]; /** length used on a rectangle, else null */ used: number | null; area: number }
export interface Result { layouts: Layout[]; left: { id: string; qty: number; why: "too big" | "no stock" }[]; cost: number }
export interface Options { gap: number; margin: number; ms: number; seed?: number; stop?: () => boolean; progress?: (p: { done: number; layouts: number; cost: number }) => void }

interface Slot { stock: Stock; area: Area; board: Board; fresh: Fresh }
/** An unused kind of stock, prepared once. */
interface Fresh { stock: Stock; areas: Area[]; free: number; size: number }

const SMOOTH = 0.05; // mm a part may grow when its outline is simplified

export function keepClear(r: Region, gap: number, smooth = SMOOTH): Region {
  const slim = r.outer.length + r.holes.reduce((s, h) => s + h.length, 0) > 24;
  // flattening keeps a curve within FINE of the true one, so the grown outline carries that too
  const g = offset([r], gap / 2 + (slim ? 0.02 : 0), "pointed").sort((a, b) => regionArea(b) - regionArea(a))[0] ?? r;
  if (!slim) return g;
  return { outer: simpler(g.outer, smooth, true), holes: g.holes.map(h => simpler(h, smooth, false)) };
}

export function usable(s: Stock, o: { gap: number; margin: number }): Region[] {
  const m = s.margin ?? o.margin, whole = offset([s.region], -(m - o.gap / 2), "pointed");
  const bad = s.bad?.length ? combine("minus", whole, offset(s.bad, o.gap / 2, "pointed")) : whole;
  return bad.sort((a, b) => regionArea(b) - regionArea(a));
}

export function fill(parts: Part[], stock: Stock[], o: Options): Result {
  const rand = rng(o.seed ?? 1); let time = clock(o.ms * 0.75, o.stop); const began = performance.now();
  const kinds = new Map<string, Kind>();
  for (const p of parts) {
    const body = keepClear(p.region, o.gap);
    // holes too small for any part only cost time
    const least = Math.min(...parts.map(q => { const b = box(q.region.outer); return Math.min(b.x1 - b.x0, b.y1 - b.y0); }));
    const holes = body.holes.filter(h => { const b = box(h); return Math.min(b.x1 - b.x0, b.y1 - b.y0) >= least; });
    kinds.set(p.id, makeKind(p.id, { outer: body.outer, holes }, p.turns));
  }
  const shelf: Fresh[] = stock.map(s => ({ stock: s, areas: usable(s, o).slice(0, 1).map(makeArea), free: s.count, size: regionArea(s.region) })).filter(f => f.areas.length);
  // leftovers first, small ones first; then new sheets, the cheapest per square mm first
  shelf.sort((a, b) => Number(!!b.stock.leftover) - Number(!!a.stock.leftover) || (a.stock.leftover ? a.size - b.size : a.stock.cost / a.size - b.stock.cost / b.size));
  const want: Kind[] = [];
  for (const p of parts) for (let i = 0; i < p.qty; i++) want.push(kinds.get(p.id)!);
  want.sort((a, b) => b.area - a.area || (a.key < b.key ? -1 : 1));

  const fits = (k: Kind, a: Area) => k.area <= a.area && k.turns.some(t => t.box.x1 <= a.box.x1 - a.box.x0 + 1e-6 && t.box.y1 <= a.box.y1 - a.box.y0 + 1e-6);
  const open = (f: Fresh): Slot => { f.free--; return { stock: f.stock, area: f.areas[0], board: new Board(f.areas[0], [], rand), fresh: f }; };
  const shut = (s: Slot) => { s.fresh.free++; };
  const room = (s: Slot) => s.area.area - s.board.items.reduce((t, i) => t + i.kind.area, 0);
  const TRIES = 260;
  const put = (s: Slot, k: Kind, tries = TRIES): boolean => {
    if (room(s) < k.area * 0.999 || !fits(k, s.area)) return false;
    const p = s.board.drop(k, tries); if (!p) return false;
    s.board.items.push(p); return true;
  };

  const left = new Map<string, { qty: number; why: "too big" | "no stock" }>();
  const miss = (k: Kind) => { const l = left.get(k.key) ?? { qty: 0, why: shelf.some(f => fits(k, f.areas[0])) ? "no stock" as const : "too big" as const }; l.qty++; left.set(k.key, l); };

  /** Biggest first over the open slots, then a new one. */
  const build = (list: Kind[], slots: Slot[], only?: (f: Fresh) => boolean): Kind[] => {
    const rest: Kind[] = [], dead = new Map<Slot, Set<string>>();
    for (const k of list) {
      let ok = false;
      // the rack before new sheet, and a sheet that is already in use before another one
      for (const old of [true, false]) {
        if (ok) break;
        for (const s of slots) { if (!!s.stock.leftover !== old || dead.get(s)?.has(k.key)) continue; if (put(s, k)) { ok = true; break; } (dead.get(s) ?? dead.set(s, new Set()).get(s)!).add(k.key); }
        if (!ok) for (const f of shelf) {
          if (!!f.stock.leftover !== old || f.free <= 0 || (only && !only(f)) || !fits(k, f.areas[0])) continue;
          const s = open(f); if (put(s, k, TRIES * 4)) { slots.push(s); ok = true; break; } shut(s);
        }
      }
      if (!ok) rest.push(k);
    }
    return rest;
  };
  let slots: Slot[] = [];
  for (const k of build(want, slots)) miss(k);

  const cost = (list = slots) => list.reduce((t, s) => t + s.stock.cost, 0);
  const tell = () => o.progress?.({ done: Math.min(1, (performance.now() - began) / Math.max(1, o.ms)), layouts: slots.length, cost: cost() });
  tell();

  /** Put one more part on a board by letting it overlap and pushing the others aside. */
  const squeezeIn = (s: Slot, k: Kind[], patience: number): boolean => {
    if (room(s) < k.reduce((t, q) => t + q.area, 0) || !k.every(q => fits(q, s.area))) return false;
    const keep = s.board.copy(), b = s.area.box;
    for (const q of k) {
      const turns = q.turns.map((t, i) => i).filter(i => q.turns[i].box.x1 <= b.x1 - b.x0 + 1e-6 && q.turns[i].box.y1 <= b.y1 - b.y0 + 1e-6);
      const t = turns[(rand() * turns.length) | 0], w = q.turns[t].box;
      s.board.items.push({ kind: q, turn: t, x: b.x0 + rand() * Math.max(0, b.x1 - b.x0 - w.x1), y: b.y0 + rand() * Math.max(0, b.y1 - b.y0 - w.y1) });
    }
    if (s.board.settle(time, patience, 2)) return true;
    s.board.items = keep; return false;
  };

  if (o.ms > 0) {
    let turn = 0, stuck = 0, tellAt = 0;
    const total = want.reduce((t, k) => t + k.area, 0);
    while (!time.over() && slots.length) {
      turn++;
      if (performance.now() > tellAt) { tell(); tellAt = performance.now() + 200; }
      if (left.size) { // parts without a place come first
        const id = [...left.keys()][(rand() * left.size) | 0], k = kinds.get(id)!;
        if (left.get(id)!.why === "no stock") for (const s of [...slots].sort((a, b) => room(b) - room(a)).slice(0, 4)) if (squeezeIn(s, [k], 40)) { const l = left.get(id)!; if (!--l.qty) left.delete(id); break; }
      }
      // choose a sheet to get rid of: dear and nearly empty ones first
      const ranked = [...slots].filter(s => s.stock.cost > 0).sort((a, b) => (b.stock.cost * room(b) / b.area.area) - (a.stock.cost * room(a) / a.area.area));
      if (!ranked.length) break;
      const pick = ranked[Math.min(ranked.length - 1, Math.floor(-Math.log(1 - rand() * 0.95) * 0.7))];
      const others = slots.filter(s => s !== pick && (!pick.stock.leftover || s.stock.leftover)), rest0 = slots.filter(s => s !== pick);
      // the parts of a leftover only move to other leftovers, never onto new metal
      // is there room for it at all?
      const spare = others.reduce((t, s) => t + Math.max(0, room(s)), 0) + shelf.filter(f => f.free > 0 && f.stock.cost < pick.stock.cost && (!pick.stock.leftover || f.stock.leftover)).reduce((t, f) => t + f.areas[0].area * Math.min(f.free, 50), 0);
      const need = pick.board.items.reduce((t, i) => t + i.kind.area, 0);
      if (spare < need) { if (++stuck > 12 || total > slots.reduce((t, s) => t + s.area.area, 0) - Math.min(...slots.map(s => s.area.area))) { if (!left.size) break; } continue; }
      const saved = slots.map(s => ({ s, items: s.board.copy() })), free = shelf.map(f => f.free);
      // move its parts one by one, big ones first
      const list = pick.board.items.map(i => i.kind).sort((a, b) => b.area - a.area);
      const rest: Kind[] = [];
      for (const k of list) {
        if (time.over()) { rest.push(k); continue; }
        let ok = false;
        for (const s of others) if (put(s, k, 120)) { ok = true; break; }
        if (!ok) for (const s of [...others].sort((a, b) => room(b) - room(a)).slice(0, 5)) if (squeezeIn(s, [k], turn < 6 ? 25 : 60)) { ok = true; break; }
        if (!ok) rest.push(k);
      }
      const extra: Slot[] = [];
      let bad = false;
      if (rest.length) { // the rest may go on something cheaper
        const budget = pick.stock.cost;
        bad = build(rest, extra, f => (!pick.stock.leftover || !!f.stock.leftover) && f.stock.cost < budget - extra.reduce((t, s) => t + s.stock.cost, 0)).length > 0 || cost(extra) >= budget - 1e-9;
      }
      if (!bad) { shut(pick); slots = [...rest0, ...extra]; stuck = 0; continue; }
      // no cheaper: keep the change if the odd sheet got emptier, since that brings the next step closer
      shelf.forEach((f, i) => { f.free = free[i]; });
      const area = rest.reduce((t, k) => t + k.area, 0);
      if (area < need * 0.999) { pick.board.items = []; if (rest.every(k => put(pick, k, 600))) { if (area < need * 0.98) stuck = 0; continue; } }
      for (const { s, items } of saved) s.board.items = items;
      // shake: swap parts between two sheets now and then
      if (slots.length > 1 && ++stuck % 3 === 0) {
        const a = slots[(rand() * slots.length) | 0], b = slots[(rand() * slots.length) | 0];
        if (a !== b && a.board.items.length && b.board.items.length) {
          const i = (rand() * a.board.items.length) | 0, j = (rand() * b.board.items.length) | 0, ka = a.board.items[i].kind, kb = b.board.items[j].kind;
          if (ka !== kb) { const sa = a.board.copy(), sb = b.board.copy(); a.board.items.splice(i, 1); b.board.items.splice(j, 1); if (!(squeezeIn(a, [kb], 25) && squeezeIn(b, [ka], 25))) { a.board.items = sa; b.board.items = sb; } }
        }
      }
    }
    // use up the rack: move parts from new metal into gaps on the leftovers
    time = clock(o.ms * 0.15, o.stop);
    const old = slots.filter(s => s.stock.leftover), skip = new Set<string>();
    if (old.length) for (const s of slots.filter(s => !s.stock.leftover).sort((a, b) => room(b) - room(a))) for (const it of [...s.board.items].sort((a, b) => b.kind.area - a.kind.area)) for (const l of old) {
      const id = `${old.indexOf(l)}/${it.kind.key}`;
      if (time.over() || skip.has(id)) continue;
      if (put(l, it.kind, 200) || squeezeIn(l, [it.kind], 25)) { s.board.items.splice(s.board.items.indexOf(it), 1); break; }
      skip.add(id);
    }
    slots.filter(s => !s.board.items.length).forEach(shut); slots = slots.filter(s => s.board.items.length);
    // the emptiest rectangle: push its parts to one end, so that one clean piece is left
    const last = slots.filter(s => s.area.plain && s.board.items.length).sort((a, b) => room(b) / b.area.area - room(a) / a.area.area)[0];
    if (last && !o.stop?.()) pull(last, clock(Math.min(4000, o.ms * 0.1), o.stop));
  }
  function pull(s: Slot, t: { over(): boolean }): void {
    const b = s.area.box, items = s.board.copy().sort((p, q) => q.kind.area - p.kind.area), keep = s.board.copy(), was = s.board.reach();
    s.board.items = [];
    for (const i of items) { const p = s.board.drop(i.kind, 300); if (!p) { s.board.items = keep; break; } s.board.items.push(p); }
    if (s.board.reach() > was) s.board.items = keep;
    squeeze(s.board, l => makeArea({ outer: [[b.x0, b.y0], [b.x0 + l, b.y0], [b.x0 + l, b.y1], [b.x0, b.y1]], holes: [] }), t);
  }
  slots = slots.filter(s => s.board.items.length);
  tell();
  const layouts = slots.map(s => ({ stock: s.stock.id, used: s.area.plain ? s.board.reach() - s.area.box.x0 : null, area: s.board.items.reduce((t, i) => t + regionArea(parts.find(p => p.id === i.kind.key)!.region), 0), parts: s.board.items.map(spot) }));
  return { layouts, left: [...left].map(([id, l]) => ({ id, ...l })), cost: cost() };
}
function spot(p: Placed): Spot { const s = p.kind.turns[p.turn]; return { id: p.kind.key, deg: s.turn.deg, mirror: s.turn.mirror, x: p.x + s.ox, y: p.y + s.oy }; }
export const place = (r: Region, s: Spot): Region => mapRegion(r, mover(s.deg, s.x, s.y, s.mirror));
