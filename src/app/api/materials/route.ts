import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { materials, type Material, NewMaterial } from "@/product/store";

export const GET = api(({ ws }) => ({ materials: materials(ws.data) }));
export const POST = api(async ({ ws, body }) => {
  const { name, sheets } = await body(NewMaterial);
  if (materials(ws.data).some(m => m.name.toLowerCase() === name.toLowerCase())) throw new Oops(409, `You already have a material called ${name}.`);
  if (ws.data.count("material") >= 500) throw new Oops(400, "That is more than 500 materials. Remove some first.");
  return db().transaction(() => {
    const material = ws.data.insert<Material>("material", { name });
    for (const { id: _, ...s } of sheets) ws.data.insert("sheet_size", { ...s, material_id: material.id });
    ws.record("material.added", name);
    return { material };
  })();
});
