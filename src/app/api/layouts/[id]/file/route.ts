import { api, download } from "@/server/api";
import type { LayoutRow, PlanRow } from "@/product/store";
import { fileName, layoutDxf, tickets } from "@/product/paper";

/** ?what=ticket (PDF) or dxf */
export const GET = api(async ({ ws, params, req }) => {
  const l = ws.data.get<LayoutRow>("layout", params.id, "That layout"), plan = ws.data.get<PlanRow>("plan", l.plan_id), at = { plan, shop: ws.name };
  if (new URL(req.url).searchParams.get("what") === "dxf") return download(new TextEncoder().encode(layoutDxf(l, at)), `${fileName(l, plan)}.dxf`, "application/dxf");
  return download(await tickets([l], at), `${fileName(l, plan)}.pdf`, "application/pdf");
});
