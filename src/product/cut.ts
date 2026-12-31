/** Marking a layout as cut, and taking that back. Parts, piece and leftovers change together or not at all. */
import { areaOf } from "../engine/shapes.ts";
import { atZero } from "../engine/contour.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Workspace } from "../server/workspace.ts";
import { nextCode, type LayoutData, type LayoutRow, type PartRow, type Piece, type PlanRow } from "./store.ts";

type Who = Pick<Workspace, "data" | "record" | "userName">;
const counts = (d: LayoutData) => { const n = new Map<string, number>(); for (const p of d.parts) n.set(p.id, (n.get(p.id) ?? 0) + 1); return n; };

/** What stands in the way of cutting this layout today, or null. */
export function blocked(data: Who["data"], l: LayoutRow): string | null {
  if (l.status === "cut") return null;
  const d = JSON.parse(l.data) as LayoutData;
  if (l.source === "rack") {
    const p = l.piece_id ? data.find<Piece>("piece", l.piece_id) : undefined;
    if (!p) return `${d.code} is no longer on record.`;
    if (p.status !== "rack") return `${d.code} was already ${p.status === "used" ? "cut" : "scrapped"}.`;
    if (p.shape !== JSON.stringify(d.shape) || p.bad !== JSON.stringify(d.bad)) return `${d.code} was changed after this plan was made.`;
    if (p.hold) return `${d.code} is on hold.`;
  }
  for (const [id, n] of counts(d)) {
    const p = data.find<PartRow>("part", id), name = d.parts.find(q => q.id === id)!;
    if (!p) return `The part ${name.name} was deleted.`;
    if (p.shape !== JSON.stringify(name.shape)) return `The part ${p.name} was changed after this plan was made.`;
    if (p.qty - p.done < n) return `Only ${p.qty - p.done} of ${p.name} ${p.qty - p.done === 1 ? "is" : "are"} still needed, and this layout makes ${n}.`;
  }
  return null;
}

export function markCut(ws: Who, id: string, opt: { keep: number[]; location: string; heat: string }): { codes: string[] } {
  return db().transaction(() => {
    const { data } = ws, l = data.get<LayoutRow>("layout", id, "That layout");
    if (l.status === "cut") throw new Oops(409, `This layout was already marked as cut by ${l.cut_by}.`, "already");
    if (data.get<PlanRow>("plan", l.plan_id).status !== "ready") throw new Oops(409, "This plan is not ready.");
    const why = blocked(data, l); if (why) throw new Oops(409, `${why} Plan again to get a layout that fits.`, "stale");
    const d = JSON.parse(l.data) as LayoutData, codes: string[] = [], made: string[] = [];
    for (const [pid, n] of counts(d)) data.update("part", pid, { done: data.get<PartRow>("part", pid).done + n });
    if (l.piece_id) data.update("piece", l.piece_id, { status: "used" });
    for (const i of [...new Set(opt.keep)]) {
      const q = d.leftovers[i]; if (!q) throw new Oops(400, "That leftover is not part of this layout.");
      const shape = atZero(q.shape), p = data.insert<Piece>("piece", { code: nextCode(data), material_id: l.material_id, shape, bad: "[]", area: areaOf(shape), location: opt.location, heat: d.heat || opt.heat, origin: "cut", from_layout: l.id });
      codes.push(p.code); made.push(p.id);
    }
    data.update("layout", id, { status: "cut", cut_at: new Date().toISOString(), cut_by: ws.userName, made, kept: 0 });
    ws.record("layout.cut", d.title, undefined, `${d.parts.length} parts${codes.length ? `, back on the rack: ${codes.join(", ")}` : ""}`);
    return { codes };
  }).immediate();
}

export function undoCut(ws: Who, id: string) {
  db().transaction(() => {
    const { data } = ws, l = data.get<LayoutRow>("layout", id, "That layout"), d = JSON.parse(l.data) as LayoutData;
    if (l.status !== "cut") throw new Oops(409, "This layout is not marked as cut.");
    for (const pid of JSON.parse(l.made) as string[]) {
      const p = data.find<Piece>("piece", pid);
      if (p && p.status === "used") throw new Oops(409, `The leftover ${p.code} was cut since then. Undo that layout first.`);
      if (p) data.remove("piece", pid);
    }
    for (const [pid, n] of counts(d)) { const p = data.find<PartRow>("part", pid); if (p) data.update("part", pid, { done: Math.max(0, p.done - n) }); }
    if (l.piece_id && data.find("piece", l.piece_id)) data.update("piece", l.piece_id, { status: "rack" });
    data.update("layout", id, { status: "planned", cut_at: null, cut_by: null, made: "[]" });
    ws.record("layout.uncut", d.title);
  }).immediate();
}
