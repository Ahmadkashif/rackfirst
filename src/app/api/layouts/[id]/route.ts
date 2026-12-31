import { z } from "zod";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";
import { markCut, undoCut } from "@/product/cut";
import type { LayoutData, LayoutRow } from "@/product/store";

const Given = z.discriminatedUnion("do", [
  z.object({ do: z.literal("keep"), kept: z.boolean() }),
  z.object({ do: z.literal("cut"), keep: z.array(z.number().int().min(0).max(1000)).max(1000), location: z.string().trim().max(80).default(""), heat: z.string().trim().max(80).default("") }),
  z.object({ do: z.literal("undo") }),
]);
export const PATCH = api(async ({ ws, params, body }) => {
  const g = await body(Given), l = ws.data.get<LayoutRow>("layout", params.id, "That layout");
  if (g.do === "cut") { if (g.keep.length > 1) assertRoom(ws.id, "pieces", { adding: g.keep.length - 1 }); return markCut(ws, l.id, g); }
  if (g.do === "undo") { undoCut(ws, l.id); return; }
  if (l.status === "cut") throw new Oops(409, "This layout is already cut.");
  ws.data.update("layout", l.id, { kept: g.kept }); ws.record(g.kept ? "layout.kept" : "layout.freed", (JSON.parse(l.data) as LayoutData).title);
});
