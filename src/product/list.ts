/** Reads a pasted or uploaded list of leftovers: one per line, with the columns in any order when there is a heading. */
import { parseSize, type Unit } from "./units.ts";

export type ListRow = { line: number; material: string; w: number; h: number; qty: number; location: string; heat: string; cw?: number; ch?: number };
const COLUMNS: [keyof ListRow, RegExp][] = [["material", /mater|grade|gauge|stock|type/i], ["cw", /(notch|missing|corner).*(w|len)/i], ["ch", /(notch|missing|corner).*(h|wid)/i], ["qty", /qty|quant|count|pieces|pcs/i], ["heat", /heat|cert/i], ["location", /loc|rack|bin|slot|shelf|where/i], ["w", /^(w|x|len|length|long)|width/i], ["h", /^(h|y|height|wide)/i]];

export function cells(text: string): string[][] {
  const tab = text.includes("\t"), semi = !tab && (text.split("\n")[0].match(/;/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0), sep = tab ? "\t" : semi ? ";" : ",";
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const s = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; continue; }
    if (c === '"' && !cell.trim()) { quoted = true; cell = ""; } else if (c === sep) { row.push(cell.trim()); cell = ""; } else if (c === "\n") { row.push(cell.trim()); cell = ""; if (row.some(Boolean)) rows.push(row); row = []; } else cell += c;
  }
  return rows;
}

export function readList(text: string, unit: Unit): { rows: ListRow[]; problems: string[] } {
  const table = cells(text), rows: ListRow[] = [], problems: string[] = [];
  if (!table.length) return { rows, problems: ["The list is empty."] };
  let map: (keyof ListRow)[] = ["material", "w", "h", "qty", "location", "heat"], from = 0;
  const head = table[0].map(h => COLUMNS.find(([, r]) => r.test(h))?.[0]);
  if (parseSize(table[0][1] ?? "", unit) === null && head.filter(Boolean).length >= 3) {
    // "width" next to "length" means the short side
    const l = table[0].findIndex(h => /^len|long/i.test(h)), w = table[0].findIndex(h => /^width|^wide/i.test(h));
    if (l >= 0 && w >= 0) head[w] = "h";
    map = head as (keyof ListRow)[]; from = 1;
  }
  for (const need of ["material", "w", "h"] as const) if (!map.includes(need)) return { rows, problems: [`No column for the ${need === "material" ? "material" : need === "w" ? "width" : "height"} was found. Name the columns: material, width, height, quantity, location, heat number.`] };
  table.slice(from, from + 1000).forEach((r, i) => {
    const get = (k: keyof ListRow) => r[map.indexOf(k)] ?? "", line = i + from + 1, w = parseSize(get("w"), unit), h = parseSize(get("h"), unit), qty = get("qty") ? Number(get("qty")) : 1;
    if (!get("material")) return void problems.push(`Line ${line}: no material.`);
    if (!w || !h) return void problems.push(`Line ${line}: "${get("w")} x ${get("h")}" is not a size.`);
    if (!Number.isInteger(qty) || qty < 1 || qty > 200) return void problems.push(`Line ${line}: "${get("qty")}" is not a quantity from 1 to 200.`);
    const cw = parseSize(get("cw"), unit), ch = parseSize(get("ch"), unit);
    if (cw && ch && (cw >= w || ch >= h)) return void problems.push(`Line ${line}: the missing corner is larger than the piece.`);
    rows.push({ line, material: get("material").slice(0, 80), w, h, qty, location: get("location").slice(0, 80), heat: get("heat").slice(0, 80), ...(cw && ch ? { cw, ch } : {}) });
  });
  if (table.length - from > 1000) problems.push("Only the first 1,000 lines were read.");
  return { rows, problems };
}
