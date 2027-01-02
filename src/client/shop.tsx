"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Sheet, Shop } from "@/product/store";
import { CURRENCIES, parseSize, type Unit } from "@/product/units";
import { Do } from "./account-forms";
import { send } from "./send";
import { asText, Pick, Size } from "./size";

export function ShopForm({ shop }: { shop: Shop }) {
  const u = shop.unit, k = u === "in" ? 645.16 : 100, [v, setV] = useState({ unit: u as string, currency: shop.currency, gap: asText(shop.gap, u), margin: asText(shop.margin, u), min_width: asText(shop.min_width, u), min_area: String(Math.round(shop.min_area / k * 10) / 10) }), [error, setError] = useState(""), [say, setSay] = useState(""), router = useRouter(), put = (n: string) => (x: string) => setV({ ...v, [n]: x });
  return (
    <form onSubmit={async e => {
      e.preventDefault(); setError(""); setSay(""); const n = { gap: parseSize(v.gap, u), margin: parseSize(v.margin, u), min_width: parseSize(v.min_width, u), min_area: Number(v.min_area) * k };
      if (Object.values(n).some(q => q === null || !Number.isFinite(q))) return setError("Check the sizes that are marked.");
      try { await send("/api/shop", { unit: v.unit, currency: v.currency, ...n }, "PATCH"); setSay("Saved."); if (v.unit !== u) window.location.reload(); else router.refresh(); } catch (x) { setError((x as Error).message); }
    }}>
      <div className="pair"><Pick label="Units" value={v.unit} set={put("unit")} options={[["in", "Inches"], ["mm", "Millimetres"]]} /><Pick label="Currency" value={v.currency} set={put("currency")} options={CURRENCIES.map(c => [c, c])} /></div>
      <div className="pair"><Size label="Gap between parts" unit={u} value={v.gap} set={put("gap")} hint="Cut width plus what your machine needs" /><Size label="Edge to keep clear" unit={u} value={v.margin} set={put("margin")} hint="On every side of a piece" /></div>
      <div className="pair"><Size label="Narrowest leftover to keep" unit={u} value={v.min_width} set={put("min_width")} /><div className="field"><label htmlFor="ma">Smallest leftover to keep, {u === "in" ? "sq in" : "sq cm"}</label><input id="ma" type="number" min={1} step="any" value={v.min_area} onChange={e => setV({ ...v, min_area: e.target.value })} /></div></div>
      <p role="alert" data-part="error">{error}</p><p role="status">{say}</p><button type="submit">Save settings</button>
    </form>
  );
}
type Row = { id?: string; w: string; h: string; price: string };
export function MaterialForm({ unit, currency, material }: { unit: Unit; currency: string; material?: { id: string; name: string; sheets: Sheet[] } }) {
  const start: Row[] = material ? material.sheets.map(s => ({ id: s.id, w: asText(s.width, unit), h: asText(s.height, unit), price: s.price ? String(s.price) : "" })) : [unit === "in" ? { w: "96", h: "48", price: "" } : { w: "2500", h: "1250", price: "" }];
  const [name, setName] = useState(material?.name ?? ""), [rows, setRows] = useState(start), [error, setError] = useState(""), [say, setSay] = useState(""), router = useRouter(), id = material?.id ?? "new";
  const edit = (i: number, c: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...c } : r)));
  return (
    <form onSubmit={async e => {
      e.preventDefault(); setError(""); setSay(""); const sheets = rows.map(r => ({ id: r.id, width: parseSize(r.w, unit), height: parseSize(r.h, unit), price: Number(r.price.replace(/[^\d.]/g, "") || 0) }));
      if (sheets.some(s => !s.width || !s.height)) return setError("Give each sheet a width and a height, or remove it.");
      try { await send(material ? `/api/materials/${id}` : "/api/materials", { name, sheets }, material ? "PATCH" : "POST"); setSay(`Saved ${name}.`); if (!material) { setName(""); setRows(start); } router.refresh(); } catch (x) { setError((x as Error).message); }
    }}>
      <p className="field"><label htmlFor={`m-${id}`}>Material</label><input id={`m-${id}`} value={name} required maxLength={80} onChange={e => setName(e.target.value)} placeholder={unit === "in" ? "3/16 A36" : "S235 5 mm"} /></p>
      <fieldset><legend>Sheets you buy</legend>
        <p><small>The width is the side along the grain.</small></p>
        {rows.map((r, i) => <div className="row end" key={i} style={{ marginBottom: "0.75rem" }}><Size label="Width" unit={unit} value={r.w} set={w => edit(i, { w })} /><Size label="Height" unit={unit} value={r.h} set={h => edit(i, { h })} /><div className="field"><label htmlFor={`${id}-${i}`}>Price, {currency}</label><input id={`${id}-${i}`} inputMode="decimal" value={r.price} onChange={e => edit(i, { price: e.target.value })} /></div><button type="button" className="plain" aria-label={`Remove sheet ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></div>)}
        <button type="button" onClick={() => setRows([...rows, { w: "", h: "", price: "" }])}>Add a sheet size</button></fieldset>
      <p role="alert" data-part="error">{error}</p><p role="status">{say}</p>
      <button type="submit">{material ? "Save" : "Add material"}</button>
      {material && <p style={{ marginTop: "1rem" }}><Do path={`/api/materials/${id}`} method="DELETE" confirm={`Delete ${material.name}?`}>Delete this material</Do></p>}
    </form>
  );
}
