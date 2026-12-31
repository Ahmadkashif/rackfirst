import { expect, test } from "vitest";
import { join, png, signUp, upload } from "./helpers";
import { material, square } from "./rack";

test("a photo stays until the last piece that shows it is deleted", async () => {
  const o = await signUp(), m = await join(o), photo = (await o.ok("POST", "/api/files", upload("piece.png", png))).file.id as string, mat = await material(o);
  const { pieces: [a, b] } = await o.ok("POST", "/api/pieces", { material_id: mat, shape: square(400), origin: "photo", photo_id: photo, qty: 2 });
  await m.ok("DELETE", `/api/pieces/${b.id}`);
  expect((await o.get(`/api/files/${photo}`)).status).toBe(200);
  await o.ok("DELETE", `/api/pieces/${a.id}`);
  expect((await o.get(`/api/files/${photo}`)).status).toBe(404);
});
