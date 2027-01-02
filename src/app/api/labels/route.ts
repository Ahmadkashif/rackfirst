import { api, download } from "@/server/api";
import { env } from "@/server/env";
import { Oops } from "@/server/errors";
import { all, type Material, type Piece, shopOf } from "@/product/store";
import { labels } from "@/product/paper";

/** ?codes=R-0001,R-0002 or nothing for the whole rack; &on=roll for a label printer */
export const GET = api(async ({ ws, req }) => {
  const q = new URL(req.url).searchParams, codes = q.get("codes")?.split(",").filter(Boolean), names = new Map(ws.data.list<Material>("material", all).map(m => [m.id, m.name]));
  const pieces = ws.data.list<Piece>("piece", { where: { status: "rack" }, order: "code", ...all }).filter(p => !codes || codes.includes(p.code));
  if (!pieces.length) throw new Oops(404, "There are no pieces to print labels for.");
  if (pieces.length > 1000) throw new Oops(400, "That is more than 1,000 labels. Choose a material first.");
  return download(await labels(pieces.map(p => ({ ...p, material: names.get(p.material_id)! })), { unit: shopOf(ws.data).unit, minWidth: shopOf(ws.data).min_width, shop: ws.name, url: `${env.appUrl}/app/find?code=`, roll: q.get("on") === "roll" }), "rackfirst-labels.pdf", "application/pdf");
});
