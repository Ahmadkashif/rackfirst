/** Starts, follows and stops plans. Each one runs in a worker thread; at most two run at the same time. */
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type { Drawing } from "../engine/contour.ts";
import type { Region } from "../engine/geom.ts";
import type { Plan } from "../engine/plan.ts";
import type { WorkerInput } from "../engine/worker.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { scoped, type Scoped } from "../server/scoped.ts";
import { all, latestPlan, layoutsOf, materials, openParts, shopOf, type LayoutData, type LayoutRow, type Piece, type PlanRow, type PlanSummary } from "./store.ts";
import { sizes } from "./units.ts";

type Live = { workspace: string; done: number; text: string; stop: Int32Array; worker?: Worker; go: () => void; finished: Promise<void> };
const kept = globalThis as typeof globalThis & { __plans?: Map<string, Live>; __queue?: string[] };
const live = () => (kept.__plans ??= new Map());
const queue = () => (kept.__queue ??= []);
const AT_ONCE = 2;

export const progressOf = (id: string) => { const l = live().get(id); return l ? { done: l.done, text: l.text } : null; };

/** A plan that says "running" but isn't here was cut off by a restart. */
export function settle(data: Scoped, p: PlanRow): PlanRow {
  if (p.status !== "running" || live().has(p.id)) return p;
  return data.update<PlanRow>("plan", p.id, { status: "failed", error: "The server restarted while this plan was being made. Plan again." });
}

const ring = (r: [number, number][]): Drawing["outer"] => r.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4, 0]);
const drawn = (r: Region): Drawing => ({ outer: ring(r.outer), holes: r.holes.map(ring) });

export function startPlan(ws: { id: string; data: Scoped; userName: string }, opt: { ms?: number } = {}): { plan: PlanRow; finished: Promise<void> } {
  const { data } = ws, shop = shopOf(data), old = latestPlan(data);
  if (old && settle(data, old).status === "running") throw new Oops(409, "A plan is already being made. Wait for it, or stop it first.", "busy");
  const parts = openParts(ws.id);
  if (!parts.length) throw new Oops(400, "There are no open parts to plan. Add a job with parts first.");
  if (parts.reduce((s, p) => s + p.qty - p.done, 0) > 5000) throw new Oops(400, "That is more than 5,000 parts. Put some jobs on hold and plan in two rounds.");
  const mats = materials(data), used = new Set(parts.map(p => p.material_id)), rack = data.list<Piece>("piece", { where: { status: "rack" }, order: "code", ...all }).filter(p => !p.hold && used.has(p.material_id));
  // layouts that someone chose to keep stay, as long as their parts and pieces are still there
  const left = new Map(parts.map(p => [p.id, p.qty - p.done])), shapes = new Map(parts.map(p => [p.id, p.shape])), keep: LayoutRow[] = [];
  if (old) for (const l of layoutsOf(data, old.id)) {
    if (!l.kept || l.status !== "planned") continue;
    const d = JSON.parse(l.data) as LayoutData, need = new Map<string, number>();
    for (const p of d.parts) need.set(p.id, (need.get(p.id) ?? 0) + 1);
    const piece = l.piece_id ? rack.find(r => r.id === l.piece_id) : null;
    if (l.source === "rack" ? !piece || piece.shape !== JSON.stringify(d.shape) || piece.bad !== JSON.stringify(d.bad) : !mats.some(m => m.sheets.some(s => s.id === l.sheet_size_id))) continue;
    if ([...need].some(([id, n]) => (left.get(id) ?? 0) < n) || d.parts.some(p => shapes.get(p.id) !== JSON.stringify(p.shape))) continue;
    for (const [id, n] of need) left.set(id, left.get(id)! - n);
    keep.push(l);
  }
  const count = parts.reduce((s, p) => s + p.qty - p.done, 0);
  const input: WorkerInput["plan"] = {
    parts: parts.map(p => ({ id: p.id, name: p.name, material: p.material_id, shape: JSON.parse(p.shape), qty: p.qty - p.done, grain: p.grain, flip: !!p.flip })),
    rack: rack.map(r => ({ id: r.id, material: r.material_id, shape: JSON.parse(r.shape), bad: JSON.parse(r.bad) })),
    sheets: mats.filter(m => used.has(m.id)).flatMap(m => m.sheets.map(s => ({ id: s.id, material: m.id, width: s.width, height: s.height, price: s.price }))),
    gap: shop.gap, margin: shop.margin, minWidth: shop.min_width, minArea: shop.min_area, seed: 1,
    ms: opt.ms ?? Math.min(45000, 6000 + count * 220),
    kept: keep.map(l => ({ material: l.material_id, stock: l.piece_id ?? l.sheet_size_id!, parts: (JSON.parse(l.data) as LayoutData).parts.map(({ id, deg, mirror, x, y }) => ({ id, deg, mirror, x, y })) })),
  };
  const number = (old?.number ?? 0) + 1;
  const plan = data.insert<PlanRow>("plan", { number, status: "running", made_by: ws.userName, input: { gap: shop.gap, margin: shop.margin, minWidth: shop.min_width, unit: shop.unit, currency: shop.currency, parts: count, pieces: rack.length } });
  const names = Object.fromEntries(parts.map(p => [p.id, { name: p.name, job: p.job }])), shared = new SharedArrayBuffer(4), began = Date.now();

  let end!: () => void; const finished = new Promise<void>(r => { end = r; });
  const finish = (change: Record<string, unknown>, result?: Plan) => {
    if (!live().delete(plan.id)) return;
    try {
      db().transaction(() => {
        const row = data.find<PlanRow>("plan", plan.id); // the workspace may be gone
        if (!row || row.status !== "running") return;
        if (result) save(data, plan.id, result);
        data.update("plan", plan.id, { ...change, ...(result ? { result: summary(result) } : {}), seconds: (Date.now() - began) / 1000 });
      })();
    } catch (e) {
      console.error("plan", plan.id, e);
      if (data.find("plan", plan.id)) data.update("plan", plan.id, { status: "failed", error: "The plan could not be saved. Plan again." });
    }
    end(); const next = queue().shift(); if (next) live().get(next)?.go();
  };
  const summary = (r: Plan): PlanSummary => ({
    missing: r.missing, cost: r.cost, costWithoutRack: r.costWithoutRack, onRack: r.onRack, total: r.total,
    names: Object.fromEntries(Object.entries(names).map(([k, v]) => [k, `${v.name} (${v.job})`])),
    noSheet: r.groups.filter(g => !mats.find(m => m.id === g.material)!.sheets.length).map(g => mats.find(m => m.id === g.material)!.name),
    groups: r.groups.map(g => ({ material: g.material, name: mats.find(m => m.id === g.material)!.name, cost: g.cost, costWithoutRack: g.costWithoutRack, sheetsWithoutRack: g.sheetsWithoutRack, buy: g.buy.map(b => { const s = input.sheets.find(q => q.id === b.sheet)!; return { ...b, width: s.width, height: s.height }; }) })),
  });
  const save = (d: Scoped, planId: string, r: Plan) => {
    let n = 0;
    for (const g of r.groups) for (const l of g.layouts) {
      const m = mats.find(q => q.id === g.material)!, piece = l.source === "rack" ? rack.find(p => p.id === l.stock)! : null, sheet = piece ? null : m.sheets.find(s => s.id === l.stock)!;
      const body: LayoutData = {
        title: piece ? piece.code : `New sheet ${sizes(sheet!.width, sheet!.height, shop.unit)}`, code: piece?.code ?? null, material: m.name, location: piece?.location ?? "", heat: piece?.heat ?? "",
        shape: piece ? JSON.parse(piece.shape) : { outer: [[0, 0, 0], [sheet!.width, 0, 0], [sheet!.width, sheet!.height, 0], [0, sheet!.height, 0]], holes: [] },
        bad: piece ? JSON.parse(piece.bad) : [], price: sheet?.price ?? 0, share: l.share, partsArea: l.partsArea,
        parts: l.parts.map(p => ({ ...p, ...names[p.id], shape: JSON.parse(shapes.get(p.id)!) })),
        leftovers: l.leftovers.map(({ region, ...q }) => ({ ...q, shape: drawn(region) })),
      };
      d.insert("layout", { plan_id: planId, number: ++n, material_id: g.material, source: l.source, piece_id: piece?.id ?? null, sheet_size_id: sheet?.id ?? null, data: body, kept: l.kept });
    }
  };
  const go = () => {
    const l = live().get(plan.id); if (!l) return;
    const w = new Worker(/* turbopackIgnore: true */ join(process.cwd(), "src/engine/worker.ts"), { workerData: { plan: input, stop: shared } satisfies WorkerInput, execArgv: ["--disable-warning=ExperimentalWarning"], resourceLimits: { maxOldGenerationSizeMb: 512 } });
    l.worker = w; l.text = "Starting";
    w.on("message", (m: { progress?: { done: number; text: string }; result?: Plan; error?: string; detail?: string }) => {
      if (m.progress) { l.done = Math.max(l.done, m.progress.done); l.text = label(m.progress.text); }
      if (m.result) finish({ status: "ready" }, m.result);
      if (m.error) { console.error("plan", plan.id, m.detail); finish({ status: "failed", error: `${m.error} Nothing on the rack was changed.` }); }
    });
    w.on("error", e => { console.error("plan", plan.id, e); finish({ status: "failed", error: "The plan stopped because of a fault. Nothing on the rack was changed. Plan again." }); });
    w.on("exit", () => finish({ status: "cancelled" }));
  };
  const label = (t: string) => { const m = mats.find(q => t.startsWith(q.id)); return m ? m.name + t.slice(m.id.length) : t; };
  live().set(plan.id, { workspace: ws.id, done: 0, text: "Waiting for another plan to finish", stop: new Int32Array(shared), go, finished });
  if ([...live().values()].filter(l => l.worker).length < AT_ONCE) go(); else queue().push(plan.id);
  return { plan, finished };
}

/** "enough" keeps the best answer so far; "cancel" throws it away. */
export function stopPlan(data: Scoped, id: string, how: "enough" | "cancel") {
  const p = settle(data, data.get<PlanRow>("plan", id, "That plan")), l = live().get(id);
  if (p.status !== "running" || !l) throw new Oops(409, "This plan has already finished.");
  if (how === "enough" && l.worker) { Atomics.store(l.stop, 0, 1); return; }
  data.update("plan", id, { status: "cancelled" });
  live().delete(id); const i = queue().indexOf(id); if (i >= 0) queue().splice(i, 1);
  void l.worker?.terminate(); const next = queue().shift(); if (next) live().get(next)?.go();
}
export { scoped };
