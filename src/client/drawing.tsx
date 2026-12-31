"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Drawing } from "@/engine/contour";
import { sizes, type Unit } from "@/product/units";
import { Part } from "@/ui/metal";
import { type Mat, SavePiece } from "./rack";
import { send } from "./send";
import { Pick, ShapeForm } from "./size";

type Found = { shape: Drawing; w: number; h: number; area: number; holes: number };
type Read = { file: File; name: string; parts: Found[]; units: string; unitsKnown: boolean; scale: number; layers: { name: string; used: boolean; shapes: number }[]; notes: string[] };
const UNITS: [string, string][] = [["25.4", "Inches"], ["1", "Millimetres"], ["10", "Centimetres"], ["304.8", "Feet"], ["1000", "Metres"]];

async function read(file: File, scale?: number, layers?: string[]): Promise<Read> {
  const f = new FormData(); f.append("file", file); if (scale) f.append("scale", String(scale)); layers?.forEach(l => f.append("layer", l));
  return { ...(await send<Omit<Read, "file">>("/api/drawings", f)), file };
}
/** Choose DXF files and see what is in them. */
function Dxf({ files, setFiles, many }: { files: Read[]; setFiles: (f: Read[]) => void; many: boolean }) {
  const [busy, setBusy] = useState(false), [errors, setErrors] = useState<string[]>([]);
  const again = async (i: number, scale?: number, layers?: string[]) => { setErrors([]); try { const r = await read(files[i].file, scale, layers); setFiles(files.map((q, j) => (j === i ? r : q))); } catch (e) { setErrors([(e as Error).message]); } };
  return (
    <div className="stack">
      <p className="field"><label htmlFor="dxf">{many ? "DXF files" : "DXF file"}</label><input id="dxf" type="file" accept=".dxf" multiple={many} onChange={async e => { const l = [...(e.target.files ?? [])].slice(0, 40); if (!l.length) return; setBusy(true); setErrors([]); const out: Read[] = [], bad: string[] = []; for (const f of l) try { out.push(await read(f)); } catch (x) { bad.push((x as Error).message); } setFiles(out); setErrors(bad); setBusy(false); }} /></p>
      <p role="status">{busy ? "Reading the drawings" : ""}</p>
      <div role="alert">{errors.length > 0 && errors.map(e => <p key={e}>{e}</p>)}</div>
      {files.map((r, i) => <section key={r.name + i} className="block">
        <h3>{r.name}</h3><p>{r.parts.length} {r.parts.length === 1 ? "shape" : "shapes"} found.{r.parts[0] && ` The first is ${sizes(r.parts[0].w, r.parts[0].h, r.units.startsWith("in") ? "in" : "mm")}.`}</p>
        {!r.unitsKnown && <p className="fault">This file doesn&apos;t say its units. It is read as {r.units}. Check the size above.</p>}
        {r.notes.length > 0 && <ul>{r.notes.map(n => <li key={n}>{n}</li>)}</ul>}
        <details><summary>Units and layers</summary><Pick label="Units of the drawing" value={UNITS.some(([v]) => Number(v) === r.scale) ? String(r.scale) : "1"} set={v => again(i, Number(v), r.layers.filter(l => l.used).map(l => l.name))} options={UNITS} />
          <fieldset><legend>Layers to read</legend>{r.layers.map(l => <label key={l.name} className="tick"><input type="checkbox" checked={l.used} onChange={e => { const n = r.layers.filter(q => (q === l ? e.target.checked : q.used)).map(q => q.name); if (n.length) void again(i, r.scale, n); }} />{l.name} ({l.shapes} {l.shapes === 1 ? "line" : "lines"})</label>)}</fieldset></details>
      </section>)}
    </div>
  );
}
export function DrawnPiece({ unit, mats }: { unit: Unit; mats: Mat[] }) {
  const [files, setFiles] = useState<Read[]>([]), [pick, setPick] = useState(0), all = files.flatMap(f => f.parts);
  return <div className="stack"><Dxf files={files} setFiles={f => { setFiles(f); setPick(0); }} many={false} />
    {all.length > 1 && <fieldset><legend>Which shape is the piece?</legend>{all.map((p, i) => <label key={i} className="tick"><input type="radio" name="which" checked={pick === i} onChange={() => setPick(i)} /><Part shape={p.shape} />{sizes(p.w, p.h, unit)}</label>)}</fieldset>}
    {all.length > 0 && <SavePiece shape={all[pick]?.shape ?? null} mats={mats} origin="drawing" />}</div>;
}

type Row = Found & { name: string; qty: string; on: boolean };
const GRAIN: [string, string][] = [["none", "Any way round"], ["along", "Runs left to right on the part"], ["across", "Runs bottom to top on the part"]];
export function AddParts({ job, unit, mats }: { job: string; unit: Unit; mats: Mat[] }) {
  const [how, setHow] = useState<"dxf" | "sizes">("dxf"), [files, setFiles] = useState<Read[]>([]), [rows, setRows] = useState<Row[]>([]), [one, setOne] = useState<Drawing | null>(null), [v, setV] = useState({ material_id: mats[0]?.id ?? "", grain: "none", flip: false, name: "", qty: "1" }), [error, setError] = useState(""), [say, setSay] = useState(""), [busy, setBusy] = useState(false), [round, setRound] = useState(0), router = useRouter();
  const use = rows.filter(r => r.on), edit = (i: number, c: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...c } : r)));
  const save = async () => {
    setError(""); setSay(""); const list = how === "dxf" ? use.map(r => ({ name: r.name, qty: Number(r.qty), shape: r.shape })) : one ? [{ name: v.name, qty: Number(v.qty), shape: one }] : [];
    if (!list.length) return setError(how === "dxf" ? "Choose a DXF file first." : "Fill in the sizes first."); if (list.some(p => !p.name.trim())) return setError("Give every part a name."); if (list.some(p => !(p.qty >= 1) || !Number.isInteger(p.qty))) return setError("Give every part a whole quantity of 1 or more.");
    setBusy(true); try { await send("/api/parts", { job_id: job, parts: list.map(p => ({ ...p, material_id: v.material_id, grain: v.grain, flip: v.flip })) }); setSay(`Added ${list.map(p => `${p.qty} x ${p.name}`).join(", ").slice(0, 200)}.`); setFiles([]); setRows([]); setOne(null); setV({ ...v, name: "", qty: "1" }); setRound(round + 1); router.refresh(); } catch (e) { setError((e as Error).message); } setBusy(false);
  };
  return (
    <div className="stack">
      <div className="tabs"><button type="button" aria-pressed={how === "dxf"} onClick={() => setHow("dxf")}>From DXF files</button><button type="button" aria-pressed={how === "sizes"} onClick={() => setHow("sizes")}>Type sizes</button></div>
      <form className="wide" onSubmit={e => { e.preventDefault(); void save(); }}>
        {how === "dxf" ? <><Dxf key={round} files={files} many setFiles={f => { setFiles(f); setRows(f.flatMap(r => r.parts.map((p, i) => ({ ...p, name: r.parts.length > 1 ? `${r.name} ${i + 1}` : r.name, qty: "1", on: true })))); }} />
          {rows.length > 0 && <ul className="parts" style={{ marginTop: "1rem" }}>{rows.map((r, i) => <li key={i}><Part shape={r.shape} /><div className="row end"><label className="tick"><input type="checkbox" checked={r.on} onChange={e => edit(i, { on: e.target.checked })} /><span className="sr">Use {r.name}, </span>{sizes(r.w, r.h, unit)}</label><p className="field"><label htmlFor={`n${i}`}>Part name</label><input id={`n${i}`} value={r.name} maxLength={120} onChange={e => edit(i, { name: e.target.value })} /></p><p className="field" style={{ flex: "0 1 6rem" }}><label htmlFor={`q${i}`}>Quantity</label><input id={`q${i}`} type="number" min={1} max={5000} value={r.qty} onChange={e => edit(i, { qty: e.target.value })} /></p></div></li>)}</ul>}</>
          : <ShapeForm key={round} unit={unit} onShape={setOne}><div className="pair"><p className="field"><label htmlFor="n">Part name</label><input id="n" value={v.name} maxLength={120} onChange={e => setV({ ...v, name: e.target.value })} /></p><p className="field"><label htmlFor="q">Quantity</label><input id="q" type="number" min={1} max={5000} value={v.qty} onChange={e => setV({ ...v, qty: e.target.value })} /></p></div></ShapeForm>}
        {(how === "sizes" || rows.length > 0) && <div className="pair" style={{ maxWidth: "44rem", marginTop: "1rem" }}><Pick label="Material" value={v.material_id} set={material_id => setV({ ...v, material_id })} options={mats.map(m => [m.id, m.name])} /><Pick label="Grain" value={v.grain} set={grain => setV({ ...v, grain })} options={GRAIN} /><label className="tick"><input type="checkbox" checked={v.flip} onChange={e => setV({ ...v, flip: e.target.checked })} />May be flipped over</label></div>}
        <p role="alert" data-part="error">{error}</p><p role="status">{say}</p>
        {(how === "sizes" || rows.length > 0) && <button type="submit" disabled={busy}>Add to the job</button>}
      </form>
    </div>
  );
}
type P = { id: string; name: string; qty: number; done: number; material_id: string; grain: string; flip: number };
export function EditPart({ part, mats }: { part: P; mats: Mat[] }) {
  const [v, setV] = useState({ name: part.name, qty: String(part.qty), material_id: part.material_id, grain: part.grain, flip: !!part.flip }), [error, setError] = useState(""), [say, setSay] = useState(""), router = useRouter();
  return <details><summary>Change {part.name}</summary><form onSubmit={async e => { e.preventDefault(); setError(""); setSay(""); try { await send(`/api/parts/${part.id}`, { ...v, qty: Number(v.qty) }, "PATCH"); setSay("Saved."); router.refresh(); } catch (x) { setError((x as Error).message); } }}>
    <p className="field"><label htmlFor={`n-${part.id}`}>Part name</label><input id={`n-${part.id}`} value={v.name} onChange={e => setV({ ...v, name: e.target.value })} maxLength={120} /></p>
    <div className="pair"><p className="field"><label htmlFor={`q-${part.id}`}>Quantity</label><input id={`q-${part.id}`} type="number" min={1} max={5000} value={v.qty} onChange={e => setV({ ...v, qty: e.target.value })} /></p><Pick label="Material" value={v.material_id} set={material_id => setV({ ...v, material_id })} options={mats.map(m => [m.id, m.name])} /><Pick label="Grain" value={v.grain} set={grain => setV({ ...v, grain })} options={GRAIN} /></div>
    <label className="tick"><input type="checkbox" checked={v.flip} onChange={e => setV({ ...v, flip: e.target.checked })} />May be flipped over</label>
    <p role="alert" data-part="error">{error}</p><p role="status">{say}</p><button type="submit">Save</button></form></details>;
}
