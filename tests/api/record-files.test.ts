import { expect, test } from "vitest";
import { join, png, signUp, upload } from "./helpers";
import { material, square } from "./rack";

test("a member can't delete the photo of a piece on the rack", async () => {
  const o = await signUp(), m = await join(o), photo = (await o.ok("POST", "/api/files", upload("piece.png", png))).file.id as string;
  const { pieces } = await o.ok("POST", "/api/pieces", { material_id: await material(o), shape: square(400), origin: "photo", photo_id: photo });
  expect((await m.call("DELETE", `/api/files/${photo}`)).status).toBe(409);
  expect((await o.get(`/api/files/${photo}`)).status).toBe(200);
  await o.ok("DELETE", `/api/pieces/${pieces[0].id}`);
  expect((await o.get(`/api/files/${photo}`)).status).toBe(404);
});
