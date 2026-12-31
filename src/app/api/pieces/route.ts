import { api } from "@/server/api";
import { db } from "@/server/db";
import { assertRoom } from "@/server/plans";
import { addPiece, all, type Piece, PieceIn } from "@/product/store";

export const GET = api(({ ws }) => ({ pieces: ws.data.list<Piece>("piece", { order: "code", ...all }) }));
export const POST = api(async ({ ws, body }) => {
  const given = await body(PieceIn);
  assertRoom(ws.id, "pieces", { adding: given.qty });
  return db().transaction(() => {
    const pieces = Array.from({ length: given.qty }, () => addPiece(ws.data, given));
    ws.record("piece.added", pieces.map(p => p.code).join(", "));
    return { pieces: pieces.map(p => ({ id: p.id, code: p.code })) };
  })();
});
