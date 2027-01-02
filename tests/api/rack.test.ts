import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { readDxf } from "@/engine/dxf";
import type { LayoutData, PlanRow, PlanSummary } from "@/product/store";
import { db } from "@/server/db";
import { pdfText } from "./pdf-text";
import { join, signUp, upload } from "./helpers";
import { firstPlan, layouts, material, rect, replan, square } from "./rack";

const left = (id: string) => db().prepare("select done, qty from part where id = ?").get(id) as { done: number; qty: number };
const status = (id: string) => (db().prepare("select status from piece where id = ?").get(id) as { status: string }).status;

test("a plan uses the rack, marking it cut moves everything at once, and undo puts it all back", async () => {
  const p = await signUp(), s = await firstPlan(p), sum = JSON.parse((db().prepare("select * from plan where id = ?").get(s.plan) as PlanRow).result!) as PlanSummary;
  expect([sum.cost, sum.costWithoutRack, sum.onRack, sum.total]).toEqual([0, 100, 4, 4]);
  const l = s.layouts[0], d = JSON.parse(l.data) as LayoutData; expect(l.piece_id).toBe(s.piece.id); expect(d.leftovers.length).toBeGreaterThan(0);
  const { codes } = await p.ok("PATCH", `/api/layouts/${l.id}`, { do: "cut", keep: [0], location: "Slot 9" });
  expect(codes).toEqual(["R-0002"]); expect(left(s.part)).toEqual({ done: 4, qty: 4 }); expect(status(s.piece.id)).toBe("used");
  expect(db().prepare("select location, heat, origin, status from piece where code = 'R-0002' and workspace_id = ?").get(p.ws)).toEqual({ location: "Slot 9", heat: "H-77", origin: "cut", status: "rack" });
  expect((await p.call("PATCH", `/api/layouts/${l.id}`, { do: "cut", keep: [] })).status).toBe(409);
  await p.ok("PATCH", `/api/layouts/${l.id}`, { do: "undo" });
  expect(left(s.part).done).toBe(0); expect(status(s.piece.id)).toBe("rack");
  expect((await p.ok("GET", "/api/pieces")).pieces.map((q: { code: string }) => q.code)).toEqual(["R-0001"]);
  expect((db().prepare("select action from audit where workspace_id = ? order by id desc limit 2").all(p.ws) as { action: string }[]).map(a => a.action)).toEqual(["layout.uncut", "layout.cut"]);
});

test("two people can't cut the same piece, also from two different plans", async () => {
  const a = await signUp(), s = await firstPlan(a), b = await join(a), again = await replan(a);
  const both = await Promise.all([a.call("PATCH", `/api/layouts/${s.layouts[0].id}`, { do: "cut", keep: [] }), b.call("PATCH", `/api/layouts/${again.layouts[0].id}`, { do: "cut", keep: [] })]);
  expect(both.map(r => r.status).sort()).toEqual([200, 409]); expect(left(s.part).done).toBe(4);
  const row = db().prepare("select id from layout where status = 'cut' and workspace_id = ?").get(a.ws) as { id: string }, other = [s.layouts[0].id, again.layouts[0].id].find(i => i !== row.id);
  expect(() => db().prepare("update layout set status = 'cut' where id = ?").run(other)).toThrow("UNIQUE");
});

test("a layout can't be cut after its piece or its parts changed", async () => {
  const p = await signUp(), s = await firstPlan(p), cut = () => p.call("PATCH", `/api/layouts/${s.layouts[0].id}`, { do: "cut", keep: [] });
  await p.ok("PATCH", `/api/pieces/${s.piece.id}`, { shape: rect(900, 600) });
  expect((await (await cut()).json()).error).toMatch(/R-0001 was changed after this plan/);
  await p.ok("PATCH", `/api/pieces/${s.piece.id}`, { shape: rect(1000, 600) });
  await p.ok("PATCH", `/api/parts/${s.part}`, { qty: 3 }); expect((await (await cut()).json()).error).toMatch(/Only 3 of Plate are still needed/);
  await p.ok("PATCH", `/api/parts/${s.part}`, { qty: 4 }); await p.ok("PATCH", `/api/pieces/${s.piece.id}`, { status: "scrapped" }); expect((await (await cut()).json()).error).toMatch(/already scrapped/);
  await p.ok("PATCH", `/api/pieces/${s.piece.id}`, { status: "rack" }); expect((await cut()).status).toBe(200);
  expect((await p.call("PATCH", `/api/parts/${s.part}`, { qty: 2 })).status).toBe(400);
});

test("a leftover that was cut again blocks the undo of its parent", async () => {
  const p = await signUp(), s = await firstPlan(p); await p.ok("PATCH", `/api/layouts/${s.layouts[0].id}`, { do: "cut", keep: [0] });
  await p.ok("POST", "/api/parts", { job_id: s.job, parts: [{ material_id: s.m, name: "Tab", shape: square(60), qty: 1 }] });
  const two = await replan(p); expect(JSON.parse(two.layouts[0].data).code).toBe("R-0002"); await p.ok("PATCH", `/api/layouts/${two.layouts[0].id}`, { do: "cut", keep: [] });
  expect((await (await p.call("PATCH", `/api/layouts/${s.layouts[0].id}`, { do: "undo" })).json()).error).toMatch(/R-0002 was cut since then/);
});

test("kept layouts stay in the next plan, pieces and jobs on hold stay out", async () => {
  const p = await signUp(), s = await firstPlan(p); await p.ok("PATCH", `/api/layouts/${s.layouts[0].id}`, { do: "keep", kept: true });
  await p.ok("POST", "/api/parts", { job_id: s.job, parts: [{ material_id: s.m, name: "Big", shape: rect(800, 500), qty: 1 }] });
  const { pieces } = await p.ok("POST", "/api/pieces", { material_id: s.m, shape: rect(900, 700) }), two = await replan(p);
  const same = two.layouts.find(l => l.piece_id === s.piece.id)!; expect(same.kept).toBe(1);
  expect(JSON.parse(same.data).parts.map((q: { x: number; y: number }) => [q.x, q.y])).toEqual(JSON.parse(s.layouts[0].data).parts.map((q: { x: number; y: number }) => [q.x, q.y]));
  expect(two.layouts.some(l => l.piece_id === pieces[0].id)).toBe(true);
  await p.ok("PATCH", `/api/pieces/${pieces[0].id}`, { hold: true }); expect((await replan(p)).layouts.some(l => l.piece_id === pieces[0].id)).toBe(false);
  await p.ok("PATCH", `/api/jobs/${s.job}`, { hold: true }); expect((await p.call("POST", "/api/plans", {})).status).toBe(400);
});

test("a plan can be cancelled, and only one runs at a time", async () => {
  const p = await signUp(), s = await firstPlan(p), { plan } = await p.ok("POST", "/api/plans");
  expect((await p.call("POST", "/api/plans", {})).status).toBe(409); await p.ok("PATCH", `/api/plans/${plan.id}`, { stop: "cancel" });
  expect((await p.ok("GET", `/api/plans/${plan.id}`)).plan.status).toBe("cancelled"); expect(layouts(plan.id)).toEqual([]); expect(status(s.piece.id)).toBe("rack");
  db().prepare("update plan set status = 'running' where id = ?").run(plan.id); // as after a restart
  expect((await p.ok("GET", `/api/plans/${plan.id}`)).plan).toMatchObject({ status: "failed", error: expect.stringContaining("Plan again") });
});

test("papers and files: PDFs open, the DXF reads back, the order adds up", async () => {
  const p = await signUp(), s = await firstPlan(p); await p.ok("POST", "/api/parts", { job_id: s.job, parts: [{ material_id: s.m, name: "=Long, one", shape: rect(2000, 400), qty: 1 }, { material_id: s.m, name: "Giant", shape: rect(5000, 400), qty: 2 }] });
  const { plan, layouts: ls } = await replan(p), get = async (u: string) => new Uint8Array(await (await p.get(u)).arrayBuffer());
  for (const u of [`/api/plans/${plan}/file?what=tickets`, `/api/plans/${plan}/file?what=order`, `/api/layouts/${ls[0].id}/file?what=ticket`, "/api/labels", "/api/labels?codes=R-0001&on=roll"]) expect(strFromU8((await get(u)).slice(0, 5)), u).toBe("%PDF-");
  const csv = strFromU8(await get(`/api/plans/${plan}/file?what=csv`)); expect(csv.split("\r\n")[1]).toBe("Planned steel,94.488,47.244,1,100,100");
  const zip = unzipSync(await get(`/api/plans/${plan}/file?what=dxf`)); expect(Object.keys(zip)).toHaveLength(ls.length);
  const back = readDxf(strFromU8(Object.values(zip)[0]), { useLayers: ["PARTS_OUTSIDE", "PARTS_INSIDE"] }); expect(back.units).toBe("inches"); expect(back.parts).toHaveLength(JSON.parse(ls[0].data).parts.length);
  expect(await p.ok("GET", `/api/plans/${plan}`)).toBeTruthy(); const sum = JSON.parse((db().prepare("select result from plan where id = ?").get(plan) as { result: string }).result); expect(sum.missing).toEqual([expect.objectContaining({ qty: 2, why: "too big" })]); expect(sum.costWithoutRack).toBeNull();
});

test("drawings: a DXF is read, other files get a plain answer", async () => {
  const p = await signUp(), dxf = "0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n1\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\n0\n10\n0\n20\n0\n40\n2\n0\nENDSEC\n0\nEOF\n";
  const r = await p.ok("POST", "/api/drawings", upload("disc.dxf", dxf)); expect(r).toMatchObject({ name: "disc", units: "inches", parts: [{ holes: 0 }] }); expect(r.parts[0].w).toBeCloseTo(101.6, 3);
  for (const [n, t] of [["a.dwg", "AC1027"], ["b.dxf", "hello"], ["c.dxf", ""], ["d.dxf", "%PDF-1.4"]]) { const x = await p.post("/api/drawings", upload(n, t)); expect(x.status, n).toBeGreaterThanOrEqual(400); expect((await x.json()).error, n).toMatch(/DXF/); }
});

test("a pasted list goes on the rack, with its problems named", async () => {
  const p = await signUp(); await material(p, "16 ga steel");
  const text = 'Material\tLength\tWidth\tQty\tLocation\n16 GA steel\t48"\t24 1/2\t2\tA1\nCopper\t2\' 6"\t300mm\t\tB\n16 ga steel\twide\t3\t1\t\n';
  const look = await p.ok("POST", "/api/pieces/list", { text }); expect(look).toMatchObject({ total: 3, unknown: ["Copper"] }); expect(look.problems).toEqual([expect.stringContaining("Line 4")]); expect(look.rows[1]).toMatchObject({ w: 762, h: 300 });
  expect((await p.post("/api/pieces/list", { text, save: true })).status).toBe(400);
  expect((await p.ok("POST", "/api/pieces/list", { text, save: true, addMaterials: true })).added).toBe(3); expect((await p.ok("GET", "/api/pieces")).pieces).toHaveLength(3);
});

test("bad shapes and other people's ids are refused", async () => {
  const p = await signUp(), q = await signUp(), mine = await material(p), theirs = await material(q), add = (b: object) => p.post("/api/pieces", { material_id: mine, shape: square(100), ...b });
  expect((await add({ shape: { outer: [[0, 0, 0], [100, 100, 0], [100, 0, 0], [0, 100, 0]], holes: [] } })).status).toBe(400);
  expect((await add({ shape: { outer: [[0, 0, 0], [1e9, 0, 0], [0, 5, 0]], holes: [] } })).status).toBe(400);
  expect((await add({ material_id: theirs })).status).toBe(404); expect((await add({ photo_id: "nothing-here" })).status).toBe(404); expect((await add({ qty: 0 })).status).toBe(400);
  const { job } = await q.ok("POST", "/api/jobs", { name: "Theirs" }); expect((await p.post("/api/parts", { job_id: job.id, parts: [{ material_id: mine, name: "x", shape: square(10), qty: 1 }] })).status).toBe(404);
  expect((await p.call("DELETE", `/api/materials/${mine}`)).status).toBe(200);
});

test("a label never cuts off the end of a metal's name, where the gauge is", async () => {
  const p = await signUp(), on = async (name: string) => { const m = await material(p, name); await p.ok("POST", "/api/pieces", { material_id: m, shape: rect(500, 400) }); };
  await on("Sample G90 galvanized 16 ga"); await on("Hot rolled pickled and oiled A1011 CS type B steel sheet 14 ga");
  for (const on of ["", "?on=roll"]) { const text = pdfText(await (await p.get(`/api/labels${on}`)).arrayBuffer()); expect(text).toContain("Sample G90 galvanized 16 ga"); expect(text).toMatch(/Hot rolled.*\.\.\..*14 ga/); }
});

test("a leftover's ticket and label give its size without a strip that is too narrow to keep", async () => {
  const p = await signUp(), m = await material(p, "Strip steel"), q = (v: number) => v * 25.4, shape = { outer: [[0, 0, 0], [q(28.1875), 0, 0], [q(28.1875), q(26), 0], [q(0.1875), q(26), 0], [q(0.1875), q(48), 0], [0, q(48), 0]], holes: [] };
  await p.ok("POST", "/api/pieces", { material_id: m, shape, location: "Rack A" }); await p.ok("POST", "/api/pieces", { material_id: m, shape: rect(q(20), q(30)) });
  const text = pdfText(await (await p.get("/api/labels")).arrayBuffer()); expect(text).toContain('28 3/16" x 48" overall'); expect(text).toContain('28 3/16" x 26" without the narrow strip'); expect(text.match(/overall/g)).toHaveLength(1); expect(text).toContain("Rack A");
  const s = await firstPlan(p), l = s.layouts[0], d = JSON.parse(l.data) as LayoutData; db().prepare("update layout set data = ? where id = ?").run(JSON.stringify({ ...d, leftovers: [{ ...d.leftovers[0], shape }] }), l.id);
  expect(pdfText(await (await p.get(`/api/layouts/${l.id}/file?what=ticket`)).arrayBuffer())).toMatch(/28 3\/16" x 48" overall, 28 3\/16" x 26" without the narrow strip, [\d.]+ sq ft/);
});
