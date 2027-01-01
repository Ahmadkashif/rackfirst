import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
import { dayOf } from "@/server/zone";
import { layoutsOf, type PlanRow } from "@/product/store";
import { allDxf, orderCsv, orderPdf, tickets } from "@/product/paper";

/** The papers and files of a whole plan: ?what=tickets, order, csv or dxf */
export const GET = api(async ({ ws, params, req }) => {
  const plan = ws.data.get<PlanRow>("plan", params.id, "That plan"), what = new URL(req.url).searchParams.get("what"), name = `rackfirst-plan-${plan.number}`;
  if (plan.status !== "ready") throw new Oops(409, "This plan is not ready.");
  const layouts = layoutsOf(ws.data, plan.id), at = { plan, shop: ws.name };
  if (what === "tickets") { if (!layouts.length) throw new Oops(400, "This plan has no layouts."); return download(await tickets(layouts, at), `${name}-cut-tickets.pdf`, "application/pdf"); }
  if (what === "order") return download(await orderPdf({ ...at, on: dayOf(ws, plan.created_at) }), `${name}-order.pdf`, "application/pdf");
  if (what === "csv") return download(new TextEncoder().encode(orderCsv(at)), `${name}-order.csv`, "text/csv");
  if (what === "dxf") return download(allDxf(layouts, at), `${name}-dxf.zip`, "application/zip");
  throw new Oops(400, "Choose tickets, order, csv or dxf.");
});
