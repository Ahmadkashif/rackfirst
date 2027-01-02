import type { Drawing } from "../engine/contour.ts";
import { circle, line } from "../engine/contour.ts";
import { build, type Typed } from "../engine/shapes.ts";
import type { Scoped } from "../server/scoped.ts";
import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import { momentIn, today } from "../server/zone.ts";
import { markCut, undoCut } from "./cut.ts";
import { startPlan } from "./planner.ts";
import { holes, SAMPLE_PARTS } from "./sample-parts.ts";
import { addPiece, type LayoutData, type LayoutRow } from "./store.ts";
import { workday } from "./workdays.ts";

const IN = 25.4, inch = (d: Drawing): Drawing => { const c = (o: Drawing["outer"]) => o.map(([x, y, b]) => [x * IN, y * IN, b] as [number, number, number]); return { outer: c(d.outer), holes: d.holes.map(c) }; };
const T = Math.tan(Math.PI / 8); // the bulge of a quarter circle

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name, price and size is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws = { data, userName: "Sample", record: (...a: [string, (string | null)?, unknown?, unknown?]) => record({ workspaceId: id, userId: null, userName: "Sample" }, ...a) };
  const now = today({ id });
  /** Does a step now, then dates it back to a working day at the shop's own time. So the sample shop has a week behind it. */
  const on = async <T>(workdaysAgo: number, time: string, step: () => T | Promise<T>): Promise<T> => {
    const tables = ["material", "sheet_size", "piece", "job", "part", "plan", "layout", "audit"], last = tables.map(t => (db().prepare(`select coalesce(max(rowid), 0) n from ${t}`).get() as { n: number }).n);
    const out = await step(), then = momentIn({ id }, workday(now, -workdaysAgo), time).toISOString();
    // a thousandth of a second apart, so that the order stays
    tables.forEach((t, i) => db().prepare(`update ${t} set ${t === "audit" ? "at" : "created_at"} = strftime('%Y-%m-%dT%H:%M:%fZ', ?, ((rowid - ?) * 0.001) || ' seconds') where workspace_id = ? and rowid > ?`).run(then, last[i], id, last[i]));
    db().prepare("update layout set cut_at = ? where workspace_id = ? and cut_at > ?").run(then, id, then); return out;
  };
  db().prepare("update audit set at = ? where workspace_id = ? and action = 'workspace.created'").run(momentIn({ id }, workday(now, -6), "09:00").toISOString(), id);
  const mat = (name: string, ...sheets: [number, number, number][]) => { const m = data.insert<{ id: string }>("material", { name }); for (const [w, h, price] of sheets) data.insert("sheet_size", { material_id: m.id, width: w * IN, height: h * IN, price }); return m.id; };
  const [steel, stainless, alu, galv] = await on(6, "09:05", () => ["Sample A36 steel 3/16", "Sample 304 stainless 11 ga", "Sample 5052 aluminum 1/8", "Sample G90 galvanized 16 ga"].map((name, i) => { const m = mat(name, ...([[[120, 60, 385], [96, 48, 248]], [[120, 48, 610]], [[96, 48, 295]], [[96, 48, 92]]] as [number, number, number][][])[i]); ws.record("material.added", name); return m; }));

  const add = (p: Parameters<typeof addPiece>[1]) => ws.record("piece.added", addPiece(data, p).code);
  const typed = (m: string, t: Typed, location: string, heat = "", bad: Drawing[] = []) => add({ material_id: m, shape: inch(build(t)), bad: bad.map(inch), location, heat, note: "Sample piece", origin: "typed", photo_id: null, qty: 1 });
  await on(5, "08:20", () => {
    typed(steel, { kind: "corner", w: 60, h: 48, cw: 28, ch: 22, at: "tr" }, "Rack A, slot 1", "SAMPLE-4471");
    typed(steel, { kind: "rect", w: 44, h: 31 }, "Rack A, slot 1", "SAMPLE-4471");
    typed(steel, { kind: "slant", w: 52, h: 36, cw: 24, ch: 18, at: "tr" }, "Rack A, slot 2", "SAMPLE-4508", [{ outer: line([[6, 5], [13, 5], [13, 10], [6, 10]]), holes: [] }]);
    typed(steel, { kind: "rect", w: 96, h: 14 }, "Rack A, slot 3");
    typed(steel, { kind: "triangle", w: 46, h: 40 }, "Rack A, slot 3", "SAMPLE-4508");
    typed(steel, { kind: "corner", w: 38, h: 38, cw: 16, ch: 20, at: "bl" }, "Against the back wall");
  });
  await on(5, "13:45", () => {
    typed(stainless, { kind: "rect", w: 48, h: 40 }, "Rack B, slot 1", "SAMPLE-9120");
    typed(stainless, { kind: "corner", w: 66, h: 30, cw: 34, ch: 14, at: "br" }, "Rack B, slot 1", "SAMPLE-9120");
    typed(stainless, { kind: "disc", d: 30 }, "Rack B, slot 2");
    typed(alu, { kind: "slant", w: 48, h: 48, cw: 20, ch: 30, at: "tl" }, "Rack C");
    typed(alu, { kind: "rect", w: 40, h: 22 }, "Rack C");
  });
  // a drop with a round bite out of its top side
  await on(4, "09:10", () => typed(steel, { kind: "bite", w: 58, h: 34, cw: 28, ch: 14, from: 16, edge: "top" }, "Rack A, slot 2"));

  // last week's job, planned, cut and done, so that there is finished work to look at
  await on(4, "09:25", () => typed(galv, { kind: "rect", w: 52, h: 34 }, "Rack C"));

  const job = (name: string, customer: string, due: number) => { ws.record("job.added", name); return data.insert<{ id: string }>("job", { name, customer, due: workday(now, due) }).id; };
  const part = (job_id: string, material_id: string, name: string, shape: Drawing, qty: number, more: { grain?: string; flip?: boolean } = {}) => { ws.record("part.added", data.get<{ name: string }>("job", job_id).name, undefined, `${qty} x ${name}`); data.insert("part", { job_id, material_id, name, shape: inch(shape), qty, grain: more.grain ?? "none", flip: more.flip ?? false }); };
  await on(4, "10:30", () => { const j = job("Sample hinge covers", "Sample customer A", -2);
    part(j, galv, "Hinge cover", { outer: line([[0, 0], [16, 0], [16, 9], [12, 13], [0, 13]]), holes: holes([2, 2, 0.31], [14, 2, 0.31], [2, 11, 0.31]) }, 4); });
  const plan = async (ms: number) => { const p = startPlan({ id, data, userName: "Sample" }, { ms }); ws.record("plan.started", `Plan ${p.plan.number}`); await p.finished; return p.plan.id; };
  const was = await on(4, "10:42", () => plan(300)), done = data.list<LayoutRow>("layout").filter(l => l.plan_id === was);
  const cut = () => { for (const l of done) markCut(ws, l.id, { keep: (JSON.parse(l.data) as LayoutData).leftovers.map((_, i) => i), location: "Rack C", heat: "" }); };
  // marked by mistake before it was on the table, taken back, then really cut
  await on(3, "08:05", cut); await on(3, "08:09", () => done.forEach(l => undoCut(ws, l.id))); await on(3, "11:50", cut);

  await on(2, "09:30", () => { const stair = job("Sample stair, 14 treads", "Sample customer A", 3);
    part(stair, steel, "Tread bracket", SAMPLE_PARTS.tread, 28, { flip: true });
    part(stair, steel, "Landing plate", { outer: line([[0, 0], [24, 0], [24, 18], [0, 18]]), holes: holes([2, 2, 0.69], [22, 2, 0.69], [22, 16, 0.69], [2, 16, 0.69]) }, 2);
    part(stair, steel, "Post base", { outer: [[1, 0, 0], [7, 0, T], [8, 1, 0], [8, 7, T], [7, 8, 0], [1, 8, T], [0, 7, 0], [0, 1, T]], holes: holes([1.25, 1.25, 0.69], [6.75, 1.25, 0.69], [6.75, 6.75, 0.69], [1.25, 6.75, 0.69]) }, 8);
  });
  await on(1, "08:40", () => { const guard = job("Sample machine guard", "Sample customer B", 5);
    part(guard, stainless, "Guard side", SAMPLE_PARTS.guard, 2, { grain: "along" });
    part(guard, stainless, "Guard flange", { outer: circle(6, 6, 6), holes: holes([6, 6, 6.5], [6, 1.4, 0.44], [10.6, 6, 0.44], [6, 10.6, 0.44], [1.4, 6, 0.44]) }, 6);
    part(guard, alu, "Hinge strip", build({ kind: "rect", w: 18, h: 3 }), 6, { grain: "along" });
    part(guard, alu, "Corner gusset", build({ kind: "triangle", w: 10, h: 10 }), 8);
  });
  await on(1, "11:40", () => { const tank = job("Sample tank stand", "Sample customer C", 7);
    part(tank, steel, "Saddle", { outer: [[0, 0, 0], [30, 0, 0], [30, 14, 0], [26, 14, -0.55], [4, 14, 0], [0, 14, 0]], holes: [] }, 4);
    part(tank, steel, "Foot ring", SAMPLE_PARTS.ring, 4);
    part(tank, alu, "Cover panel", SAMPLE_PARTS.cover, 3);
  });
  // a real plan, made now by the same method as every other plan
  await plan(5000);
}
