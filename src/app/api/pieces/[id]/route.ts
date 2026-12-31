import { api } from "@/server/api";
import { deleteFile, fileInUse } from "@/server/files";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";
import { areaOf } from "@/engine/shapes";
import { goodShape, type Piece, PieceChange } from "@/product/store";

export const PATCH = api(async ({ ws, params, body }) => {
  const change = await body(PieceChange), old = ws.data.get<Piece>("piece", params.id, "That piece");
  if (old.status === "used") throw new Oops(409, `${old.code} was cut. Undo that layout to change it.`);
  if (change.status === "rack" && old.status !== "rack") assertRoom(ws.id, "pieces");
  if (change.material_id) ws.data.get("material", change.material_id, "That material");
  const shape = change.shape && goodShape(change.shape, "This piece");
  const piece = ws.data.update<Piece>("piece", old.id, { ...change, ...(shape ? { shape, area: areaOf(shape) } : {}) });
  const plain = Object.fromEntries(Object.entries(change).filter(([k]) => k !== "shape" && k !== "bad"));
  const what = change.status === "scrapped" ? "piece.scrapped" : change.status === "rack" && old.status !== "rack" ? "piece.restored" : change.hold === undefined ? "piece.changed" : change.hold ? "piece.held" : "piece.released";
  ws.record(what, old.code, Object.fromEntries(Object.keys(plain).map(k => [k, (old as unknown as Record<string, unknown>)[k]])), { ...plain, ...(shape ? { shape: "changed" } : {}), ...(change.bad ? { "bad areas": change.bad.length } : {}) });
  return { piece: { id: piece.id, code: piece.code } };
});
export const DELETE = api(({ ws, params }) => {
  const p = ws.data.get<Piece>("piece", params.id, "That piece");
  if (p.status === "used") throw new Oops(409, `${p.code} was cut, so its record stays. Undo that layout first.`);
  ws.data.remove("piece", p.id);
  // One photo can show several pieces. It goes with the last of them.
  if (p.photo_id && ws.data.find("file", p.photo_id) && !fileInUse(ws.id, p.photo_id)) deleteFile(ws.id, p.photo_id);
  ws.record("piece.deleted", p.code);
});
