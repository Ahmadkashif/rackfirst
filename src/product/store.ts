/** The product's rows, what may be sent to change them, and the reads that pages share. */
import { z } from "zod";
import type { Drawing } from "../engine/contour.ts";
import type { Leftover } from "../engine/leftover.ts";
import type { Spot } from "../engine/fill.ts";
import type { Grain, Plan as Result } from "../engine/plan.ts";
import { areaOf, sound } from "../engine/shapes.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Unit } from "./units.ts";
import { CURRENCIES } from "./units.ts";

export type Shop = { id: string; unit: Unit; currency: string; gap: number; margin: number; min_width: number; min_area: number; next_code: number };
export type Material = { id: string; name: string };
export type Sheet = { id: string; material_id: string; width: number; height: number; price: number };
export type Job = { id: string; name: string; customer: string; due: string | null; hold: number; created_at: string };
export type PartRow = { id: string; job_id: string; material_id: string; name: string; shape: string; qty: number; done: number; grain: Grain; flip: number };
export type Piece = { id: string; code: string; material_id: string; shape: string; bad: string; area: number; location: string; heat: string; note: string; origin: "typed" | "photo" | "list" | "drawing" | "cut"; photo_id: string | null; status: "rack" | "used" | "scrapped"; hold: number; from_layout: string | null; created_at: string };
export type PlanRow = { id: string; number: number; status: "running" | "ready" | "failed" | "cancelled"; error: string | null; made_by: string; input: string; result: string | null; seconds: number | null; created_at: string };
export type LayoutRow = { id: string; plan_id: string; number: number; material_id: string; source: "rack" | "sheet"; piece_id: string | null; sheet_size_id: string | null; data: string; kept: number; status: "planned" | "cut"; cut_at: string | null; cut_by: string | null; made: string };

/** A layout with everything needed to draw it, as it was when the plan was made. */
export type LayoutData = {
  title: string; code: string | null; material: string; location: string; heat: string;
  shape: Drawing; bad: Drawing[]; price: number; share: number; partsArea: number;
  parts: (Spot & { name: string; job: string; shape: Drawing })[];
  leftovers: (Omit<Leftover, "region"> & { shape: Drawing })[];
};
export type PlanSummary = Pick<Result, "missing" | "cost" | "costWithoutRack" | "onRack" | "total"> & {
  groups: { material: string; name: string; cost: number; costWithoutRack: number | null; sheetsWithoutRack: number | null; buy: { sheet: string; width: number; height: number; qty: number; price: number }[] }[];
  names: Record<string, string>; noSheet: string[];
};

const text = (max: number) => z.string().trim().max(max);
const node = z.tuple([z.number(), z.number(), z.number()]);
const contour = z.array(node).min(2).max(20000);
export const DrawingIn = z.object({ outer: contour, holes: z.array(contour).max(2000) });
const mm = z.number().finite();
const id = z.string().min(1).max(64);

export const ShopChange = z.object({
  unit: z.enum(["in", "mm"]), currency: z.enum(CURRENCIES as [string, ...string[]]),
  gap: mm.min(0, "The gap can't be negative").max(100, "The gap is too large"), margin: mm.min(0, "The edge margin can't be negative").max(200, "The edge margin is too large"),
  min_width: mm.min(10, "The narrowest leftover must be at least 10 mm").max(3000), min_area: mm.min(100).max(1e7),
}).partial();
const SheetIn = z.object({ id: id.optional(), width: mm.min(50, "Sheets must be at least 50 mm").max(20000), height: mm.min(50, "Sheets must be at least 50 mm").max(20000), price: z.number().min(0, "The price can't be negative").max(1e6) });
export const NewMaterial = z.object({ name: text(80).min(1, "Give the material a name"), sheets: z.array(SheetIn).max(20).default([]) });
export const PieceIn = z.object({
  material_id: id, shape: DrawingIn, bad: z.array(DrawingIn).max(40).default([]), location: text(80).default(""), heat: text(80).default(""), note: text(500).default(""),
  origin: z.enum(["typed", "photo", "list", "drawing"]).default("typed"), photo_id: id.nullable().default(null), qty: z.number().int().min(1).max(200).default(1),
});
export const PieceChange = z.object({ material_id: id, shape: DrawingIn, bad: z.array(DrawingIn).max(40), location: text(80), heat: text(80), note: text(500), hold: z.boolean(), status: z.enum(["rack", "scrapped"]) }).partial();
export const NewJob = z.object({ name: text(120).min(1, "Give the job a name"), customer: text(120).default(""), due: z.string().regex(/^\d{4}-\d\d-\d\d$/, "Use a full date").nullable().default(null) });
export const JobChange = z.object({ name: text(120).min(1, "Give the job a name"), customer: text(120), due: z.string().regex(/^\d{4}-\d\d-\d\d$/, "Use a full date").nullable(), hold: z.boolean() }).partial();
export const PartIn = z.object({ material_id: id, name: text(120).min(1, "Give the part a name"), shape: DrawingIn, qty: z.number().int("Use a whole number of parts").min(1, "At least 1 part").max(5000), grain: z.enum(["none", "along", "across"]).default("none"), flip: z.boolean().default(false) });
export const PartChange = PartIn.omit({ shape: true }).extend({ grain: z.enum(["none", "along", "across"]), flip: z.boolean() }).partial();

export function shopOf(data: Scoped): Shop {
  return data.list<Shop>("shop", { limit: 1 })[0] ?? data.insert<Shop>("shop", {});
}
/** The next rack code. Codes are never used twice. */
export function nextCode(data: Scoped): string {
  const s = shopOf(data); data.update("shop", s.id, { next_code: s.next_code + 1 });
  return `R-${String(s.next_code).padStart(4, "0")}`;
}
/** Checks a drawing, or answers with a message the person can act on. */
export function goodShape(d: Drawing, what?: string): Drawing {
  try { return sound(d, what); } catch (e) { throw new Oops(400, (e as Error).message, "bad_shape"); }
}
export function addPiece(data: Scoped, p: z.infer<typeof PieceIn>, more: Record<string, unknown> = {}): Piece {
  data.get("material", p.material_id, "That material");
  if (p.photo_id && !data.find("file", p.photo_id)) throw new Oops(404, "That photo was not found.");
  const shape = goodShape(p.shape, "This piece"), { qty: _q, ...rest } = p; void _q;
  return data.insert<Piece>("piece", { ...rest, shape, bad: p.bad, area: areaOf(shape), code: nextCode(data), ...more });
}
export const all = { limit: 100000 };
export const materials = (data: Scoped) => data.list<Material>("material", { order: "name", ...all }).map(m => ({ ...m, sheets: data.list<Sheet>("sheet_size", { where: { material_id: m.id }, order: "width", ...all }) }));
export type JobSummary = Job & { parts: number; qty: number; done: number };
export const jobs = (workspaceId: string) => db().prepare(`select j.*, count(p.id) parts, coalesce(sum(p.qty), 0) qty, coalesce(sum(p.done), 0) done from job j left join part p on p.job_id = j.id
  where j.workspace_id = ? group by j.id order by (coalesce(sum(p.qty), 0) > 0 and sum(p.qty) = sum(p.done)), j.due is null, j.due, j.created_at`).all(workspaceId) as JobSummary[];
export type OpenPart = PartRow & { job: string; material: string };
export const openParts = (workspaceId: string) => db().prepare(`select p.*, j.name job, m.name material from part p join job j on j.id = p.job_id join material m on m.id = p.material_id
  where p.workspace_id = ? and p.done < p.qty and j.hold = 0 order by m.name, j.due is null, j.due, p.created_at`).all(workspaceId) as OpenPart[];
export const latestPlan = (data: Scoped) => data.list<PlanRow>("plan", { order: "number", desc: true, limit: 1 })[0] as PlanRow | undefined;
export const layoutsOf = (data: Scoped, plan: string) => data.list<LayoutRow>("layout", { where: { plan_id: plan }, order: "number", ...all });
