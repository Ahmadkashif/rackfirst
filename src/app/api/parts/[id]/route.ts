import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { PartChange, type PartRow } from "@/product/store";

const short = (p: PartRow) => ({ name: p.name, qty: p.qty, grain: p.grain, flip: !!p.flip });
export const PATCH = api(async ({ ws, params, body }) => {
  const change = await body(PartChange), old = ws.data.get<PartRow>("part", params.id, "That part");
  if (change.material_id) { ws.data.get("material", change.material_id, "That material"); if (old.done && change.material_id !== old.material_id) throw new Oops(409, `${old.done} of ${old.name} ${old.done === 1 ? "is" : "are"} already cut, so its material can't change.`); }
  if (change.qty !== undefined && change.qty < old.done) throw new Oops(400, `${old.done} of ${old.name} ${old.done === 1 ? "is" : "are"} already cut. The quantity can't be lower.`);
  const part = ws.data.update<PartRow>("part", old.id, change);
  ws.record("part.changed", part.name, short(old), short(part));
  return { part: { id: part.id, name: part.name } };
});
export const DELETE = api(({ ws, params }) => { ws.record("part.deleted", ws.data.remove<PartRow>("part", params.id, "That part").name); });
