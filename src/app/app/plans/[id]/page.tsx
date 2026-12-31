import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { latestPlan, type PlanRow } from "@/product/store";
import { pageWorkspace } from "@/server/page";
import { PlanView } from "@/ui/plan-view";

export const metadata: Metadata = { title: "Plan" };
export default async function Page({ params }: PageProps<"/app/plans/[id]">) {
  const ws = await pageWorkspace(), plan = ws.data.find<PlanRow>("plan", (await params).id);
  if (!plan) notFound(); if (plan.status !== "ready") redirect("/app");
  return <PlanView ws={ws} plan={plan} latest={latestPlan(ws.data)?.id === plan.id} />;
}
