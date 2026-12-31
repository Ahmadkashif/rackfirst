import { api } from "@/server/api";
import { startPlan } from "@/product/planner";
import type { PlanRow } from "@/product/store";

export const GET = api(({ ws }) => ({ plans: ws.data.list<PlanRow>("plan", { order: "number", desc: true }).map(({ id, number, status, made_by, created_at }) => ({ id, number, status, made_by, created_at })) }));
export const POST = api(({ ws }) => {
  const { plan } = startPlan(ws);
  ws.record("plan.started", `Plan ${plan.number}`);
  return { plan: { id: plan.id, number: plan.number } };
});
