import { z } from "zod";
import { api } from "@/server/api";
import { progressOf, settle, stopPlan } from "@/product/planner";
import type { PlanRow } from "@/product/store";

export const GET = api(({ ws, params }) => {
  const p = settle(ws.data, ws.data.get<PlanRow>("plan", params.id, "That plan"));
  return { plan: { id: p.id, number: p.number, status: p.status, error: p.error, progress: progressOf(p.id) } };
});
export const PATCH = api(async ({ ws, params, body }) => {
  const { stop } = await body(z.object({ stop: z.enum(["enough", "cancel"]) })), p = ws.data.get<PlanRow>("plan", params.id, "That plan");
  stopPlan(ws.data, p.id, stop);
  if (stop === "cancel") ws.record("plan.cancelled", `Plan ${p.number}`);
});
