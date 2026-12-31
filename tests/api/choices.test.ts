/** Every shop setting a person can pick, from the setting to the papers. */
import { readFileSync } from "node:fs";
import { strFromU8 } from "fflate";
import sharp from "sharp";
import { expect, test } from "vitest";
import { readDxf } from "@/engine/dxf";
import { plain } from "@/product/paper";
import { CURRENCIES, money } from "@/product/units";
import { signUp, upload } from "./helpers";
import { firstPlan, material, rect, replan } from "./rack";

test.each(CURRENCIES)("a shop that pays in %s gets its order list and tickets", async currency => {
  const p = await signUp(); await p.ok("PATCH", "/api/shop", { currency });
  for (const v of [385, 1290.5]) expect(plain(money(v, currency))).toBe(money(v, currency)); // the price is printed as it is shown
  expect((await p.ok("GET", "/api/shop")).shop.currency).toBe(currency); expect(money(1290, currency)).toMatch(/1,290$/);
  const m = await material(p, "Plate"), { job } = await p.ok("POST", "/api/jobs", { name: "Job" }); await p.ok("POST", "/api/parts", { job_id: job.id, parts: [{ material_id: m, name: "Door", shape: rect(900, 700), qty: 2 }] });
  const { plan } = await replan(p); for (const what of ["order", "tickets"]) { const r = await p.get(`/api/plans/${plan}/file?what=${what}`); expect(r.status, what).toBe(200); expect(Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-"); }
});
test.each([["in", "inches", "94.488"], ["mm", "millimetres", "2400"]])("a shop that works in %s gets its files in %s", async (unit, units, width) => {
  const p = await signUp(); await p.ok("PATCH", "/api/shop", { unit }); const s = await firstPlan(p);
  const dxf = await (await p.get(`/api/layouts/${s.layouts[0].id}/file?what=dxf`)).text(), back = readDxf(dxf, { useLayers: ["PIECE"] }); expect(back.units).toBe(units);
  const xs = back.parts[0].outer.map(q => q[0]); expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1000, 0);
  await p.ok("POST", "/api/parts", { job_id: s.job, parts: [{ material_id: s.m, name: "Long", shape: rect(2000, 400), qty: 1 }] });
  const { plan } = await replan(p), csv = strFromU8(new Uint8Array(await (await p.get(`/api/plans/${plan}/file?what=csv`)).arrayBuffer())); expect(csv.split("\r\n")[1]).toContain(`,${width},`);
  for (const u of [`/api/plans/${plan}/file?what=tickets`, "/api/labels", "/api/labels?on=roll"]) expect((await p.get(u)).status, u).toBe(200);
});
test.each(["png", "jpeg", "webp"] as const)("a %s photo is kept with its piece", async kind => {
  const p = await signUp(), m = await material(p), photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#667788" } })[kind]().toBuffer();
  const { file } = await p.ok("POST", "/api/files", upload(`plate.${kind}`, photo)); const got = await p.get(`/api/files/${file.id}`); expect(got.status).toBe(200); expect(got.headers.get("content-type")).toBe(`image/${kind}`);
  await p.ok("POST", "/api/pieces", { material_id: m, shape: rect(500, 300), origin: "photo", photo_id: file.id });
  expect((await p.ok("GET", "/api/pieces")).pieces[0]).toMatchObject({ origin: "photo", photo_id: file.id });
});
test("no command lets the web framework report usage", () => {
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
  for (const [name, run] of Object.entries(scripts)) if (/\bnext /.test(run)) expect(run, name).toMatch(/^NEXT_TELEMETRY_DISABLED=1 /);
});
test("names from other languages stay readable on paper", () => { expect(plain("T\u00fcr \u00d85 \u0141\u00f3d\u017a, \u010desk\u00fd d\u00edl")).toBe("T\u00fcr \u00d85 L\u00f3dz, cesk\u00fd d\u00edl"); });
