import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";
import { build } from "@/engine/shapes";
import { readList } from "@/product/list";
import { addPiece, materials, shopOf } from "@/product/store";

const Given = z.object({ text: z.string().max(400_000, "That list is too long"), save: z.boolean().default(false), addMaterials: z.boolean().default(false) });

/** Reads a list and shows what it found. With `save` it puts the pieces on the rack. */
export const POST = api(async ({ ws, body }) => {
  const { text, save, addMaterials } = await body(Given), { rows, problems } = readList(text, shopOf(ws.data).unit), known = new Map(materials(ws.data).map(m => [m.name.toLowerCase(), m.id]));
  const unknown = [...new Map(rows.filter(r => !known.has(r.material.toLowerCase())).map(r => [r.material.toLowerCase(), r.material])).values()], total = rows.reduce((s, r) => s + r.qty, 0);
  if (!save) return { rows, problems, unknown, total };
  if (!rows.length) throw new Oops(400, "There is nothing to add in this list.");
  if (unknown.length && !addMaterials) throw new Oops(400, `These materials are new: ${unknown.join(", ")}. Tick the box to add them.`);
  assertRoom(ws.id, "pieces", { adding: total });
  return db().transaction(() => {
    for (const name of unknown) known.set(name.toLowerCase(), ws.data.insert<{ id: string }>("material", { name }).id);
    const ids: string[] = [];
    for (const r of rows) for (let i = 0; i < r.qty; i++) ids.push(addPiece(ws.data, { material_id: known.get(r.material.toLowerCase())!, shape: build(r.cw && r.ch ? { kind: "corner", w: r.w, h: r.h, cw: r.cw, ch: r.ch, at: "tr" } : { kind: "rect", w: r.w, h: r.h }), bad: [], location: r.location, heat: r.heat, note: "", origin: "list", photo_id: null, qty: 1 }).id);
    ws.record("piece.added", `${ids.length} pieces from a list`);
    return { added: ids.length, problems };
  })();
});
