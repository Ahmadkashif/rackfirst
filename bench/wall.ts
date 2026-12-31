/** Writes the picture on the home page from the newest sample plan: DATA_DIR=... node bench/wall.ts [codes] */
import { DatabaseSync } from "node:sqlite";
import { writeFileSync } from "node:fs";
import { path, sizeOf } from "../src/engine/shapes.ts";
import { shown } from "../src/engine/ticket.ts";
import type { LayoutData } from "../src/product/store.ts";
const db = new DatabaseSync(`${process.env.DATA_DIR ?? "data"}/app.db`), plan = db.prepare("select id, result from plan where status = 'ready' order by created_at desc limit 1").get() as { id: string; result: string }, codes = (process.argv[2] ?? "R-0008,R-0002,R-0003,R-0012,R-0005,R-0006").split(",");
const rows = (db.prepare("select data from layout where plan_id = ?").all(plan.id) as { data: string }[]).map(r => JSON.parse(r.data) as LayoutData), res = JSON.parse(plan.result);
const out = codes.map(c => rows.find(r => r.code === c)).filter(r => !!r).map(r => { const { w, h } = sizeOf(r.shape), d = (g: LayoutData["shape"]) => path(g, (x, y) => [Math.round(x * 10) / 10, Math.round((h - y) * 10) / 10], true); return { code: r.code!, w: Math.round(w), h: Math.round(h), plate: d(r.shape), bad: r.bad.map(d), back: r.leftovers.map(l => d(l.shape)), parts: shown(r.parts).parts.map(p => d(p.drawing)) }; });
writeFileSync(new URL("../src/site/wall.json", import.meta.url), JSON.stringify(out));
console.log(`${out.length} pieces, ${JSON.stringify(out).length} bytes; ${res.onRack} of ${res.total} parts, cost ${res.cost}, without the rack ${res.costWithoutRack}`);
