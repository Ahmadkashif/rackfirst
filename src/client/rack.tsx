"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Drawing } from "@/engine/contour";
import { build, sizeOf } from "@/engine/shapes";
import { parseSize, sizes, type Unit } from "@/product/units";
import { Metal } from "@/ui/metal";
import { send } from "./send";
import { asText, Pick, ShapeForm, Size } from "./size";

export type Mat = { id: string; name: string };
/** Material, place and heat number, then save. Remembers the last ones, since pieces come in runs. */
export function SavePiece({ shape, mats, origin, more, qty: many = true, onSaved }: { shape: Drawing | null; mats: Mat[]; origin: "typed" | "photo" | "drawing"; more?: () => Promise<Record<string, unknown>>; qty?: boolean; onSaved?: () => void }) {
  const [v, setV] = useState({ material_id: mats[0]?.id ?? "", location: "", heat: "", note: "", qty: "1" }), [busy, setBusy] = useState(false), [error, setError] = useState(""), [made, setMade] = useState<{ id: string; code: string }[]>([]), router = useRouter();
  const put = (k: string) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  return (
    <form onSubmit={async e => {
      e.preventDefault(); setError(""); setMade([]); if (!shape) { setError(origin === "photo" ? "Mark the paper and the piece first." : "Fill in the sizes first."); return; }
      setBusy(true); try { const r = await send<{ pieces: { id: string; code: string }[] }>("/api/pieces", { ...v, qty: Number(v.qty), shape, origin, ...(await more?.()) }); setMade(r.pieces); router.refresh(); onSaved?.(); } catch (x) { setError((x as Error).message); } setBusy(false);
    }}>
      <Pick label="Material" value={v.material_id} set={x => setV({ ...v, material_id: x })} options={mats.map(m => [m.id, m.name])} />
      <div className="pair">
        <p className="field"><label htmlFor="p-loc">Where it is</label><input id="p-loc" value={v.location} onChange={put("location")} maxLength={80} placeholder="Rack A, slot 2" /></p>
        <p className="field"><label htmlFor="p-heat">Heat number</label><input id="p-heat" placeholder="If you track it" value={v.heat} onChange={put("heat")} maxLength={80} /></p>
        {many && <p className="field"><label htmlFor="p-qty">How many like this</label><input id="p-qty" type="number" min={1} max={200} value={v.qty} onChange={put("qty")} /></p>}
      </div>
      <p role="alert" data-part="error">{error}</p>
      <p role="status">{made.length > 0 && <>Added {made.length > 4 ? `${made.length} pieces` : made.map(m => m.code).join(", ")}. <a href={`/api/labels?codes=${made.map(m => m.code).join(",")}`}>Print {made.length === 1 ? "its label" : "the labels"}</a></>}</p>
      <button type="submit" disabled={busy}>Put on the rack</button>
    </form>
  );
}
export function TypedPiece({ unit, mats }: { unit: Unit; mats: Mat[] }) {
  const [shape, setShape] = useState<Drawing | null>(null);
  return <><ShapeForm unit={unit} onShape={setShape} /><SavePiece shape={shape} mats={mats} origin="typed" /></>;
}

type Look = { rows: { line: number; material: string; w: number; h: number; qty: number; location: string; heat: string; cw?: number }[]; problems: string[]; unknown: string[]; total: number };
export function ListPieces({ unit }: { unit: Unit }) {
  const [text, setText] = useState(""), [look, setLook] = useState<Look | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [add, setAdd] = useState(true), router = useRouter();
  const go = async (save: boolean) => { setBusy(true); setError(""); try { const r = await send<Look & { added: number }>("/api/pieces/list", { text, save, addMaterials: add }); if (save) router.push("/app/rack"); else setLook(r); } catch (e) { setError((e as Error).message); } setBusy(false); };
  return (
    <div className="stack">
      <form onSubmit={e => { e.preventDefault(); void go(false); }}>
        <p>Paste rows from a spreadsheet, or choose a CSV file. Columns: material, width, height, quantity, location, heat number. The width is the side along the grain. For an L shape add notch width and notch height.</p>
        <p className="field"><label htmlFor="list">Your list</label><textarea id="list" value={text} onChange={e => { setText(e.target.value); setLook(null); }} placeholder={unit === "in" ? "16 ga steel, 48, 24 1/2, 2, Rack A" : "S235 2 mm, 1200, 600, 2, Rack A"} /></p>
        <p className="field"><label htmlFor="csv">Or a CSV file</label><input id="csv" type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" onChange={async e => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setLook(null); } }} /></p>
        <button type="submit" disabled={busy || !text.trim()}>Check the list</button>
      </form>
      <p role="alert">{error}</p>
      {look && <section aria-live="polite">
        <h2>{look.total} {look.total === 1 ? "piece" : "pieces"} found</h2>
        {look.problems.length > 0 && <div className="fault"><p>These lines are left out:</p><ul>{look.problems.slice(0, 20).map(p => <li key={p}>{p}</li>)}</ul></div>}
        {look.rows.length > 0 && <><div className="scroll"><table><thead><tr><th>Material</th><th>Size</th><th>Quantity</th><th>Where</th><th>Heat</th></tr></thead><tbody>{look.rows.slice(0, 50).map(r => <tr key={r.line}><td>{r.material}</td><td>{sizes(r.w, r.h, unit)}{r.cw ? ", L shape" : ""}</td><td>{r.qty}</td><td>{r.location}</td><td>{r.heat}</td></tr>)}</tbody></table></div>{look.rows.length > 50 && <p>and {look.rows.length - 50} more lines</p>}
          {look.unknown.length > 0 && <label className="tick"><input type="checkbox" checked={add} onChange={e => setAdd(e.target.checked)} />Add the new materials: {look.unknown.join(", ")}</label>}
          <button type="button" className="go" disabled={busy} onClick={() => go(true)}>Put {look.total} on the rack</button></>}
      </section>}
    </div>
  );
}

type Row = { id: string; code: string; material_id: string; location: string; heat: string; note: string };
export function EditPiece({ piece, mats }: { piece: Row; mats: Mat[] }) {
  const [v, setV] = useState(piece), [say, setSay] = useState(""), [error, setError] = useState(""), router = useRouter(), put = (k: string) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  return (
    <form onSubmit={async e => { e.preventDefault(); setSay(""); setError(""); try { const { material_id, location, heat, note } = v; await send(`/api/pieces/${piece.id}`, { material_id, location, heat, note }, "PATCH"); setSay("Saved."); router.refresh(); } catch (x) { setError((x as Error).message); } }}>
      <Pick label="Material" value={v.material_id} set={x => setV({ ...v, material_id: x })} options={mats.map(m => [m.id, m.name])} />
      <p className="field"><label htmlFor="e-loc">Where it is</label><input id="e-loc" value={v.location} onChange={put("location")} maxLength={80} /></p>
      <p className="field"><label htmlFor="e-heat">Heat number</label><input id="e-heat" value={v.heat} onChange={put("heat")} maxLength={80} /></p>
      <p className="field"><label htmlFor="e-note">Note</label><input id="e-note" value={v.note} onChange={put("note")} maxLength={500} /></p>
      <p role="alert" data-part="error">{error}</p><p role="status">{say}</p><button type="submit">Save</button>
    </form>
  );
}
/** Mark places that can't be used: drag on the drawing, or type where they are. */
export function BadAreas({ id, shape, bad: first, unit, locked }: { id: string; shape: Drawing; bad: Drawing[]; unit: Unit; locked: boolean }) {
  const { w, h } = sizeOf(shape), pad = Math.max(w, h) * 0.012 + 1, none = { x: "", y: "", w: "", h: "" };
  const [bad, setBad] = useState(first), [v, setV] = useState(none), [error, setError] = useState(""), box = useRef<HTMLDivElement>(null), from = useRef<[number, number] | null>(null), router = useRouter();
  const at = (e: React.PointerEvent): [number, number] => { const r = box.current!.getBoundingClientRect(), k = (w + 2 * pad) / r.width; return [Math.max(0, Math.min(w, (e.clientX - r.left) * k - pad)), Math.max(0, Math.min(h, h - ((e.clientY - r.top) * k - pad)))]; };
  const num = (t: string) => parseSize(t, unit), made = (() => { const a = [v.x || "0", v.y || "0", v.w, v.h].map(num); if (a.some(q => q === null) || !a[2] || !a[3]) return null; const r = build({ kind: "rect", w: a[2], h: a[3] }); return { outer: r.outer.map(([x, y, b]) => [x + a[0]!, y + a[1]!, b] as [number, number, number]), holes: [] } as Drawing; })();
  const save = async (list: Drawing[]) => { setError(""); try { await send(`/api/pieces/${id}`, { bad: list }, "PATCH"); setBad(list); setV(none); router.refresh(); } catch (e) { setError((e as Error).message); } };
  return (
    <div className="stack">
      <div ref={box} className={locked ? "" : "drag"} style={locked ? undefined : { touchAction: "pan-y", cursor: "crosshair" }}
        onPointerDown={e => { if (!locked && e.pointerType !== "touch") { from.current = at(e); e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerMove={e => { if (!from.current) return; const [a, b] = from.current, [c, d] = at(e); if (Math.abs(a - c) + Math.abs(b - d) > 5) setV({ x: asText(Math.min(a, c), unit), y: asText(Math.min(b, d), unit), w: asText(Math.abs(a - c), unit), h: asText(Math.abs(b - d), unit) }); }}
        onPointerUp={() => { from.current = null; }}>
        <Metal shape={shape} bad={made ? [...bad, made] : bad} say={`${sizes(w, h, unit)}${bad.length ? `, ${bad.length} bad ${bad.length === 1 ? "area" : "areas"}` : ""}`} />
      </div>
      {!locked && <details open={bad.length > 0 || undefined}><summary>Mark a bad area (rust, a dent, an old cut)</summary>
        <p>Drag over it on the drawing with a mouse, or type where it is. No part will be placed there.</p>
        <div className="pair"><Size label="From the left" unit={unit} value={v.x} set={x => setV({ ...v, x })} /><Size label="From the bottom" unit={unit} value={v.y} set={y => setV({ ...v, y })} /><Size label="Width" unit={unit} value={v.w} set={w => setV({ ...v, w })} /><Size label="Height" unit={unit} value={v.h} set={h => setV({ ...v, h })} /></div>
        <div className="row"><button type="button" disabled={!made} onClick={() => save([...bad, made!])}>Add this bad area</button>{bad.map((_, i) => <button key={i} type="button" className="plain" onClick={() => save(bad.filter((_, j) => j !== i))}>Remove bad area {i + 1}</button>)}</div>
      </details>}
      <p role="alert">{error}</p>
    </div>
  );
}
