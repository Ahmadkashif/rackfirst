import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { materials, type Material, NewMaterial, type Sheet } from "@/product/store";

/** Sends the whole material: sheet sizes that are left out are removed. */
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<Material>("material", params.id, "That material"), { name, sheets } = await body(NewMaterial);
  if (materials(ws.data).some(m => m.id !== old.id && m.name.toLowerCase() === name.toLowerCase())) throw new Oops(409, `You already have a material called ${name}.`);
  return db().transaction(() => {
    const had = ws.data.list<Sheet>("sheet_size", { where: { material_id: old.id } });
    for (const s of had) if (!sheets.some(q => q.id === s.id)) ws.data.remove("sheet_size", s.id);
    for (const { id, ...s } of sheets) if (id && had.some(q => q.id === id)) ws.data.update("sheet_size", id, s); else ws.data.insert("sheet_size", { ...s, material_id: old.id });
    const material = ws.data.update<Material>("material", old.id, { name }), short = (l: { width: number; height: number; price: number }[]) => l.map(s => `${Math.round(s.width)} x ${Math.round(s.height)} mm at ${s.price}`).join("; ");
    ws.record("material.changed", name, `${old.name}: ${short(had)}`, `${name}: ${short(sheets)}`);
    return { material };
  })();
});
export const DELETE = api(({ ws, params }) => {
  const m = ws.data.get<Material>("material", params.id, "That material");
  const used = (t: string) => (db().prepare(`select count(*) n from ${t} where workspace_id = ? and material_id = ?`).get(ws.id, m.id) as { n: number }).n;
  const pieces = used("piece"), parts = used("part"), layouts = used("layout");
  if (pieces || parts || layouts) throw new Oops(409, `${m.name} is used by ${pieces} pieces, ${parts} parts and ${layouts} layouts, so it can't be deleted.`);
  ws.data.remove("material", m.id); ws.record("material.deleted", m.name);
});
