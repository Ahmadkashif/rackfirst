import { db } from "@/server/db";
import type { LayoutRow } from "@/product/store";
import type { Person } from "./helpers";

export const rect = (w: number, h: number) => ({ outer: [[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], holes: [] });
export const square = (a: number) => rect(a, a);
let n = 0;
export async function material(p: Person, name = `Steel ${++n}`, sheets: unknown[] = [{ width: 2400, height: 1200, price: 100 }]): Promise<string> {
  const had = (await p.ok("GET", "/api/materials")).materials.find((m: { name: string }) => m.name === name);
  return had?.id ?? (await p.ok("POST", "/api/materials", { name, sheets })).material.id;
}
/** Waits for a plan to end. */
export async function ended(p: Person, id: string) {
  for (let i = 0; i < 400; i++) { const { plan } = await p.ok("GET", `/api/plans/${id}`); if (plan.status !== "running") return plan; await new Promise(r => setTimeout(r, 50)); }
  throw new Error("The plan never ended");
}
export const layouts = (plan: string) => db().prepare("select * from layout where plan_id = ? order by number").all(plan) as LayoutRow[];
/** A small shop with a rack, a job and a finished plan. */
export async function firstPlan(p: Person) {
  const m = await material(p, "Planned steel");
  const { pieces } = await p.ok("POST", "/api/pieces", { material_id: m, shape: rect(1000, 600), location: "Slot 1", heat: "H-77" });
  const { job } = await p.ok("POST", "/api/jobs", { name: "Frame" });
  const { parts } = await p.ok("POST", "/api/parts", { job_id: job.id, parts: [{ material_id: m, name: "Plate", shape: rect(300, 200), qty: 4 }] });
  return { m, piece: pieces[0] as { id: string; code: string }, job: job.id as string, part: parts[0].id as string, ...(await replan(p)) };
}
export async function replan(p: Person) {
  const { plan } = await p.ok("POST", "/api/plans");
  await p.ok("PATCH", `/api/plans/${plan.id}`, { stop: "enough" }).catch(() => {});
  const end = await ended(p, plan.id); if (end.status !== "ready") throw new Error(JSON.stringify(end));
  return { plan: plan.id as string, layouts: layouts(plan.id) };
}
