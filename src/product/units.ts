/** Sizes the way shops write them: 12 1/2, 3/16, 4' 6", 300, 12.5mm. Always kept in mm. */
export type Unit = "in" | "mm";

export function parseSize(text: string, unit: Unit): number | null {
  let s = text.trim().toLowerCase().replace(/[\u2032\u2019]/g, "'").replace(/[\u2033\u201d]/g, '"').replace(/,(?=\d{3}\b)/g, "").replace(",", ".");
  if (!s) return null;
  const own = /(mm|cm|m|in|inch|inches|ft|")$/.exec(s)?.[1]; let k = unit === "in" ? 25.4 : 1;
  if (own === "mm") k = 1; else if (own === "cm") k = 10; else if (own === "m") k = 1000; else if (own === "ft") k = 304.8; else if (own) k = 25.4;
  if (own) s = s.slice(0, -own.length).trim();
  let feet = 0; const f = /^(\d+(?:\.\d+)?)\s*'\s*-?\s*/.exec(s);
  if (f) { feet = parseFloat(f[1]) * 304.8; s = s.slice(f[0].length); k = 25.4; if (!s) return feet; }
  const m = /^(?:(\d+(?:\.\d+)?|\.\d+)(?:[\s-]+(\d+)\/(\d+))?|(\d+)\/(\d+))$/.exec(s);
  if (!m) return null;
  const v = m[4] ? +m[4] / +m[5] : parseFloat(m[1]) + (m[2] ? +m[2] / +m[3] : 0);
  return Number.isFinite(v) ? feet + v * k : null;
}

/** Inches as fractions when they are close to a 1/16, else three decimals. */
export function size(mm: number, unit: Unit, mark = true): string {
  if (unit === "mm") return `${Math.round(mm * 10) / 10}${mark ? " mm" : ""}`;
  const v = mm / 25.4, x = Math.round(v * 16), q = mark ? '"' : "";
  if (Math.abs(v - x / 16) > 0.004) return `${v.toFixed(3).replace(/\.?0+$/, "")}${q}`;
  const whole = Math.floor(x / 16); let a = x % 16, b = 16; while (a && a % 2 === 0) { a /= 2; b /= 2; }
  return a ? `${whole ? `${whole} ` : ""}${a}/${b}${q}` : `${whole}${q}`;
}
export const sizes = (w: number, h: number, unit: Unit) => (unit === "in" ? `${size(w, unit)} x ${size(h, unit)}` : `${size(w, unit, false)} x ${size(h, unit)}`);
export const area = (mm2: number, unit: Unit) => (unit === "in" ? `${(mm2 / 92903.04).toFixed(1)} sq ft` : `${(mm2 / 1e6).toFixed(2)} m²`);
/** Size of a leftover. An L or a slanted piece is named as such, so that nobody expects a full rectangle. */
export const shapeSize = (w: number, h: number, mm2: number, unit: Unit, core?: Core) => (core ? `odd shape, ${sizes(w, h, unit)} overall, ${coreWords(core, unit)}, ${area(mm2, unit)}` : mm2 < w * h * 0.97 ? `odd shape, ${sizes(w, h, unit)} overall, ${area(mm2, unit)}` : `${sizes(w, h, unit)}, ${area(mm2, unit)}`);
/** The size without the narrow strips, where a piece has some. Else the overall size promises too much. */
export type Core = { w: number; h: number } | null;
export const coreWords = (c: NonNullable<Core>, unit: Unit) => `${sizes(c.w, c.h, unit)} without the narrow strip`;
export const money = (v: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
export const CURRENCIES = ["USD", "CAD", "AUD", "NZD", "GBP", "EUR"];
