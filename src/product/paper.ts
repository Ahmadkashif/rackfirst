/** Everything that leaves the app: cut tickets, labels, order lists and DXF files. */
import fontkit from "@pdf-lib/fontkit";
import { strToU8, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { degrees, PDFDocument, type PDFFont, type PDFPage, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { flatten, line, toRegion, type Contour, type Drawing } from "../engine/contour.ts";
import { writeDxf } from "../engine/dxf.ts";
import { box } from "../engine/geom.ts";
import { withoutStrips } from "../engine/leftover.ts";
import { path, sizeOf } from "../engine/shapes.ts";
import { cutWords, shown } from "../engine/ticket.ts";
import type { LayoutData, LayoutRow, Piece, PlanRow, PlanSummary } from "./store.ts";
import { area, coreWords, money, shapeSize, size, sizes, type Unit } from "./units.ts";

type At = { plan: PlanRow; shop: string };
/** `minWidth` is missing in plans made before January 2, 2027. */
type PlanInput = { gap: number; margin: number; minWidth?: number; unit: Unit; currency: string };
const input = (p: PlanRow) => JSON.parse(p.input) as PlanInput;
const INK = rgb(0.09, 0.11, 0.2), SOFT = rgb(0.36, 0.39, 0.46), LINE = rgb(0.72, 0.75, 0.79), DYE = rgb(0.13, 0.17, 0.5), PALE = rgb(0.9, 0.92, 0.95), MARK = rgb(1, 0.82, 0.2), BAD = rgb(0.75, 0.2, 0.15);

type Fonts = { r: PDFFont; b: PDFFont };
async function start(title: string): Promise<{ doc: PDFDocument; f: Fonts }> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const file = (n: string) => readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "assets/fonts", n));
  const f = { r: await doc.embedFont(file("archivo-latin-400-normal.ttf"), { subset: true }), b: await doc.embedFont(file("archivo-latin-700-normal.ttf"), { subset: true }) };
  doc.setTitle(title); doc.setProducer("Rackfirst"); doc.setCreator("Rackfirst");
  return { doc, f };
}
/** Letters that the printed font has; others lose their accent or become "?". */
const NEAR: Record<string, string> = { "€": "€", "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "ı": "i", "\u2013": "-", "\u2014": "-" };
export const plain = (s: string) => [...s.replace(/\s+/g, " ")].map(c => NEAR[c] ?? (c.charCodeAt(0) < 0x100 && c.charCodeAt(0) >= 0x20 ? c : /[\u2018\u2019]/.test(c) ? "'" : /[\u201c\u201d]/.test(c) ? '"' : c.normalize("NFKD").replace(/[^\x20-\x7e]/g, "") || "?")).join("");
const fit = (s: string, font: PDFFont, pt: number, width: number) => { let t = plain(s); if (font.widthOfTextAtSize(t, pt) <= width) return t; while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, pt) > width) t = t.slice(0, -1); return `${t.trimEnd()}...`; };
const put = (p: PDFPage, s: string, x: number, y: number, pt: number, font: PDFFont, width = 1000, color = INK) => p.drawText(fit(s, font, pt, width), { x, y, size: pt, font, color });

/** A metal's name ends with its gauge: make the letters smaller first, then leave out the middle, never the end. */
const fitName = (s: string, font: PDFFont, pt: number, least: number, width: number) => {
  const t = plain(s); let size = pt; while (size > least && font.widthOfTextAtSize(t, size) > width) size -= 0.5;
  let out = t, keep = t.length; while (font.widthOfTextAtSize(out, size) > width) { keep--; const end = Math.ceil(keep / 2); out = `${t.slice(0, keep - end).trimEnd()}...${t.slice(t.length - end).trimStart()}`; }
  return { text: out, size };
};
const right = (p: PDFPage, s: string, x: number, y: number, pt: number, font: PDFFont, color = INK) => p.drawText(plain(s), { x: x - font.widthOfTextAtSize(plain(s), pt), y, size: pt, font, color });

/** Draws a layout inside a box on the page. */
function drawLayout(p: PDFPage, f: Fonts, d: LayoutData, X: number, Y: number, W: number, H: number, unit: Unit) {
  const b = box(flatten(d.shape.outer)), w = b.x1, h = b.y1, k = Math.min(W / w, H / h), ox = X + (W - w * k) / 2, oy = Y + (H - h * k) / 2;
  const at = (x: number, y: number): [number, number] => [x * k, (h - y) * k];
  const fill = (g: Drawing | Contour[], color: ReturnType<typeof rgb> | undefined, border?: ReturnType<typeof rgb>, thick = 0.6, dash?: number[]) => p.drawSvgPath(path(g, at, true), { x: ox, y: oy + h * k, color, borderColor: border, borderWidth: border ? thick : 0, borderDashArray: dash });
  fill([d.shape.outer], PALE, INK, 1.1); for (const o of d.shape.holes) fill([o], rgb(1, 1, 1), INK, 1.1);
  for (const q of d.leftovers) fill(q.shape, rgb(1, 0.95, 0.75));
  fill([d.shape.outer], undefined, INK, 1.1);
  for (const o of d.bad) fill([o.outer], rgb(0.96, 0.85, 0.83), BAD, 0.6);
  const s = shown(d.parts);
  for (const q of s.parts) { fill([q.drawing.outer], rgb(1, 1, 1), DYE, 0.8); for (const o of q.drawing.holes) fill([o], PALE, DYE, 0.6); }
  for (const q of d.leftovers) if (!q.cut.length) fill(q.shape, rgb(1, 0.95, 0.75));
  for (const q of s.parts) { const pt = Math.max(4.5, Math.min(13, q.label[2] * k * 1.1)), t = String(q.no), tw = f.b.widthOfTextAtSize(t, pt); p.drawText(t, { x: ox + q.label[0] * k - tw / 2, y: oy + q.label[1] * k - pt * 0.35, size: pt, font: f.b, color: DYE }); }
  for (const q of d.leftovers) for (let i = 0; i + 1 < q.cut.length; i++) p.drawLine({ start: { x: ox + q.cut[i][0] * k, y: oy + q.cut[i][1] * k }, end: { x: ox + q.cut[i + 1][0] * k, y: oy + q.cut[i + 1][1] * k }, thickness: 1.2, color: BAD, dashArray: [5, 3] });
  const wt = size(w, unit), ht = size(h, unit);
  p.drawText(plain(wt), { x: ox + w * k / 2 - f.r.widthOfTextAtSize(plain(wt), 9) / 2, y: oy - 13, size: 9, font: f.r, color: INK });
  p.drawText(plain(ht), { x: ox - 5, y: oy + h * k / 2 - f.r.widthOfTextAtSize(plain(ht), 9) / 2, size: 9, font: f.r, color: INK, rotate: degrees(90) });
  p.drawCircle({ x: ox, y: oy, size: 2.6, color: BAD });
}

export async function tickets(layouts: LayoutRow[], { plan, shop }: At): Promise<Uint8Array<ArrayBuffer>> {
  const { doc, f } = await start(`Cut tickets, plan ${plan.number}`), { unit, gap, margin, minWidth } = input(plan), page: [number, number] = unit === "in" ? [612, 792] : [595, 842];
  for (const l of layouts) {
    const d = JSON.parse(l.data) as LayoutData, s = shown(d.parts), [W, H] = page, M = 40, inner = W - 2 * M; let p = doc.addPage(page), y = H - M;
    put(p, `${shop}, plan ${plan.number}, layout ${l.number}`, M, y - 8, 9, f.r, inner, SOFT); y -= 40;
    put(p, d.title, M, y, 26, f.b, inner - 130);
    const word = d.parts.length === 1 ? "part" : "parts"; right(p, word, W - M, y, 12, f.r); right(p, String(d.parts.length), W - M - f.r.widthOfTextAtSize(word, 12) - 5, y, 26, f.b); y -= 19;
    const facts = [d.material, l.source === "rack" ? (d.location ? `Location: ${d.location}` : "Location not noted") : "New sheet", d.heat ? `Heat ${d.heat}` : ""].filter(Boolean).join(". ");
    put(p, facts, M, y, 12, f.r, inner); y -= 14;
    const room = 360; drawLayout(p, f, d, M + 14, y - room + 8, inner - 14, room - 22, unit); y -= room + 14;
    put(p, `Zero is the red dot, the lower left corner of the box around the piece. Gap ${size(gap, unit)}, edge ${size(margin, unit)}.`, M, y, 9, f.r, inner, SOFT); y -= 20;
    const head = () => { put(p, "No.", M, y, 9, f.b); put(p, "Part", M + 32, y, 9, f.b); put(p, "Job", M + 230, y, 9, f.b); put(p, "Size", M + 370, y, 9, f.b); right(p, "Qty", W - M, y, 9, f.b); y -= 5; p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: INK }); y -= 14; };
    head();
    for (const k of s.kinds) {
      if (y < 90) { p = doc.addPage(page); y = H - M - 10; put(p, `${d.title}, continued`, M, y, 12, f.b, inner); y -= 24; head(); }
      put(p, String(k.no), M, y, 11, f.b); put(p, k.name, M + 32, y, 11, f.r, 190); put(p, k.job, M + 230, y, 11, f.r, 132); put(p, sizes(k.w, k.h, unit), M + 370, y, 11, f.r, 130);
      const q = String(k.count); p.drawText(q, { x: W - M - f.b.widthOfTextAtSize(q, 11), y, size: 11, font: f.b, color: INK }); y -= 6; p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: LINE }); y -= 13;
    }
    y -= 14;
    for (const q of d.leftovers) {
      if (y < 60) { p = doc.addPage(page); y = H - M - 10; }
      const z = sizeOf(q.shape); y -= 4; p.drawRectangle({ x: M, y: y - 5, width: 4, height: 24, color: MARK });
      const back = `Back on the rack: ${shapeSize(z.w, z.h, q.area, unit, minWidth ? withoutStrips(toRegion(q.shape), minWidth) : null)}`;
      put(p, back, M + 12, y + 9, f.b.widthOfTextAtSize(plain(back), 11) > inner - 12 ? 9 : 11, f.b, inner - 12); put(p, cutWords(q.cut, v => size(v, unit)), M + 12, y - 3, 10, f.r, inner - 12); y -= 26;
    }
    put(p, "Cut by ____________________     Date ______________     Then mark this layout as cut in Rackfirst.", M, 34, 9, f.r, inner, SOFT);
  }
  return (await doc.save()) as Uint8Array<ArrayBuffer>;
}

const summary = (p: PlanRow) => JSON.parse(p.result!) as PlanSummary;
/** "2027-01-04" as "January 4, 2027". */
const longDay = (d: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "long" }).format(new Date(d));
/** `on` is the day the plan was made, where the shop is, such as "2027-01-04". */
export async function orderPdf({ plan, shop, on }: At & { on: string }): Promise<Uint8Array<ArrayBuffer>> {
  const { doc, f } = await start(`Order list, plan ${plan.number}`), { unit, currency } = input(plan), s = summary(plan), page: [number, number] = unit === "in" ? [612, 792] : [595, 842], [W, H] = page, M = 48; let p = doc.addPage(page), y = H - M - 20;
  put(p, "Metal to order", M, y, 24, f.b); y -= 18; put(p, `${shop}, plan ${plan.number}, ${longDay(on)}`, M, y, 11, f.r, W - 2 * M, SOFT); y -= 34;
  const col = [M, M + 210, W - M - 160, W - M - 90], buys = s.groups.flatMap(g => g.buy.map(b => ({ ...b, name: g.name })));
  if (!buys.length) { put(p, "Nothing to order. Every part comes from the rack.", M, y, 13, f.b); y -= 26; } else {
    ["Material", "Sheet", "Qty", "Price"].forEach((t, i) => put(p, t, col[i], y, 9, f.b)); right(p, "Total", W - M, y, 9, f.b); y -= 6; p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: INK }); y -= 17;
    for (const b of buys) {
      if (y < 100) { p = doc.addPage(page); y = H - M - 20; }
      put(p, b.name, col[0], y, 11, f.r, 200); put(p, sizes(b.width, b.height, unit), col[1], y, 11, f.r, 130); put(p, String(b.qty), col[2], y, 11, f.b); put(p, money(b.price, currency), col[3], y, 11, f.r);
      const t = money(b.qty * b.price, currency); p.drawText(t, { x: W - M - f.r.widthOfTextAtSize(t, 11), y, size: 11, font: f.r, color: INK }); y -= 7; p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: LINE }); y -= 15;
    }
    const t = money(s.cost, currency); y -= 4; put(p, "Total at your own prices", col[1], y, 12, f.b); p.drawText(t, { x: W - M - f.b.widthOfTextAtSize(t, 12), y, size: 12, font: f.b, color: INK }); y -= 30;
  }
  if (s.missing.length) { put(p, "Not covered by this order", M, y, 12, f.b); y -= 17; for (const m of s.missing) { if (y < 50) { p = doc.addPage(page); y = H - M - 20; } put(p, `${m.qty} x ${s.names[m.id]}: ${m.why === "too big" ? "too big for your sheet sizes and pieces" : "no sheet size entered for this material"}`, M, y, 10, f.r, W - 2 * M); y -= 14; } }
  return (await doc.save()) as Uint8Array<ArrayBuffer>;
}
const cell = (v: string | number) => { const s = String(v), t = typeof v === "string" && /^[=+\-@\t]/.test(s) ? `'${s}` : s; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export function orderCsv({ plan }: At): string {
  const { unit, currency } = input(plan), s = summary(plan), rows: (string | number)[][] = [["Material", `Width (${unit})`, `Height (${unit})`, "Quantity", `Price each (${currency})`, `Total (${currency})`]], n = (v: number) => Math.round((unit === "in" ? v / 25.4 : v) * 1000) / 1000;
  for (const g of s.groups) for (const b of g.buy) rows.push([g.name, n(b.width), n(b.height), b.qty, b.price, Math.round(b.qty * b.price * 100) / 100]);
  return rows.map(r => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export const fileName = (l: LayoutRow, plan: PlanRow) => { const d = JSON.parse(l.data) as LayoutData; return `plan-${plan.number}-layout-${l.number}-${d.code ?? "new-sheet"}`; };
export function layoutDxf(l: LayoutRow, { plan }: At): string {
  const d = JSON.parse(l.data) as LayoutData, { unit } = input(plan), s = shown(d.parts), cut = (c: Contour, layer: string, closed = true) => ({ layer, contour: c, closed });
  const shapes = [d.shape.outer, ...d.shape.holes].map(c => cut(c, "PIECE")).concat(d.bad.map(q => cut(q.outer, "BAD_AREA")), s.parts.flatMap(p => [...p.drawing.holes.map(h => cut(h, "PARTS_INSIDE")), cut(p.drawing.outer, "PARTS_OUTSIDE")]), d.leftovers.filter(q => q.cut.length).map(q => cut(line(q.cut), "SEPARATING_CUT", false)));
  return writeDxf(shapes, s.parts.map(p => ({ layer: "NUMBERS", x: p.label[0] - p.label[2] * 0.3, y: p.label[1] - p.label[2] * 0.3, size: Math.max(3, p.label[2] * 0.6), text: String(p.no) })),
    [{ name: "PIECE", color: 8 }, { name: "BAD_AREA", color: 1 }, { name: "PARTS_INSIDE", color: 3 }, { name: "PARTS_OUTSIDE", color: 5 }, { name: "SEPARATING_CUT", color: 30 }, { name: "NUMBERS", color: 9 }], unit === "in" ? 25.4 : 1);
}
export const allDxf = (ls: LayoutRow[], at: At) => zipSync(Object.fromEntries(ls.map(l => [`${fileName(l, at.plan)}.dxf`, strToU8(layoutDxf(l, at))]))) as Uint8Array<ArrayBuffer>;

/** 4 x 2 inch labels: ten on a letter page (2 columns, 5 rows), or one on each page for a label printer. */
export async function labels(pieces: (Piece & { material: string })[], { unit, minWidth, shop, url, roll }: { unit: Unit; minWidth: number; shop: string; url: string; roll: boolean }): Promise<Uint8Array<ArrayBuffer>> {
  const { doc, f } = await start("Rack labels"), W = 288, H = 144; let page!: PDFPage;
  for (let i = 0; i < pieces.length; i++) {
    const q = pieces[i], n = i % 10; let x = 0, y = 0;
    if (roll) page = doc.addPage([W, H]); else { if (n === 0) page = doc.addPage([612, 792]); x = 11 + (n % 2) * (W + 14); y = 792 - 36 - (Math.floor(n / 2) + 1) * H; }
    const code = QRCode.create(url + encodeURIComponent(q.code), { errorCorrectionLevel: "M" }), m = code.modules, u = 92 / m.size;
    for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) page.drawRectangle({ x: x + W - 106 + c * u, y: y + H - 14 - (r + 1) * u, width: u + 0.05, height: u + 0.05, color: rgb(0, 0, 0) });
    const shape = JSON.parse(q.shape) as Drawing, z = sizeOf(shape);
    put(page, q.code, x + 14, y + H - 40, 30, f.b, 165); const name = fitName(q.material, f.b, 12, 8, 160); put(page, name.text, x + 14, y + H - 58, name.size, f.b);
    const core = withoutStrips(toRegion(shape), minWidth), low = core ? 12 : 0; if (core) put(page, coreWords(core, unit), x + 14, y + H - 86, 9, f.r, 160);
    put(page, sizes(z.w, z.h, unit) + (core ? " overall" : ""), x + 14, y + H - 74, 12, f.r, 160); put(page, [q.location, q.heat && `Heat ${q.heat}`].filter(Boolean).join(", "), x + 14, y + H - 90 - low, 9, f.r, 160);
    const k = Math.min(70 / z.w, (32 - low) / z.h); page.drawSvgPath(path(shape, (a, b) => [a * k, (z.h - b) * k], true), { x: x + 14, y: y + 14 + z.h * k, color: PALE, borderColor: INK, borderWidth: 0.7 });
    put(page, shop, x + W - 106, y + 16, 8, f.r, 92, SOFT);
  }
  return (await doc.save()) as Uint8Array<ArrayBuffer>;
}
