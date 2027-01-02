"use client";
import { type ReactNode, useId, useState } from "react";
import type { Drawing } from "@/engine/contour";
import { build, type Typed } from "@/engine/shapes";
import { parseSize, size, type Unit } from "@/product/units";
import { Metal } from "@/ui/metal";

/** A size box that takes 12 1/2, 4' 6", 300 mm and so on. */
export function Size({ label, unit, value, set, hint }: { label: string; unit: Unit; value: string; set: (v: string) => void; hint?: string }) {
  const id = useId(), bad = value !== "" && parseSize(value, unit) === null;
  return <div className="field"><label htmlFor={id}>{label}, {unit}</label><input id={id} value={value} inputMode="text" autoComplete="off" onChange={e => set(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad || hint ? `${id}-h` : undefined} />{bad ? <small id={`${id}-h`} style={{ color: "var(--bad)" }}>Write a size like {unit === "in" ? `12 1/2 or 4' 6"` : "300 or 12.5"}</small> : hint && <small id={`${id}-h`}>{hint}</small>}</div>;
}
export const asText = (mm: number, unit: Unit) => size(mm, unit, false);
export function Pick({ label, value, set, options }: { label: string; value: string; set: (v: string) => void; options: [string, string][] }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={e => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>;
}

type Kind = Typed["kind"];
const KINDS: [Kind, string][] = [["rect", "Rectangle"], ["corner", "L shape, a corner is missing"], ["slant", "One corner cut off at an angle"], ["bite", "A round bite out of one side"], ["triangle", "Triangle with a square corner"], ["disc", "Round"], ["ring", "Round with a hole"]];
/** Typed sizes with a live drawing. */
export function ShapeForm({ unit, onShape, children, bad = [] }: { unit: Unit; onShape: (d: Drawing | null) => void; children?: ReactNode; bad?: Drawing[] }) {
  const [v, setV] = useState({ kind: "rect" as Kind, w: "", h: "", cw: "", ch: "", d: "", hole: "", at: "tr", from: "", edge: "top" }), [shape, setShape] = useState<Drawing | null>(null), [error, setError] = useState("");
  const put = (k: string) => (x: string) => {
    const n = { ...v, [k]: x }; setV(n); const p = (t: string) => parseSize(t, unit) ?? 0;
    const need = n.kind === "disc" ? [n.d] : n.kind === "ring" ? [n.d, n.hole] : n.kind === "corner" || n.kind === "slant" || n.kind === "bite" ? [n.w, n.h, n.cw, n.ch] : [n.w, n.h];
    let d: Drawing | null = null; setError("");
    if (need.every(t => p(t) > 0) && (n.kind !== "bite" || parseSize(n.from, unit) !== null)) try { d = build({ kind: n.kind, w: p(n.w), h: p(n.h), cw: p(n.cw), ch: p(n.ch), d: p(n.d), hole: p(n.hole), at: n.at, from: p(n.from), edge: n.edge } as Typed); } catch (e) { setError((e as Error).message); }
    setShape(d); onShape(d);
  };
  const round = v.kind === "disc" || v.kind === "ring", odd = v.kind === "corner" || v.kind === "slant";
  return (
    <div className="two">
      <div>
        <Pick label="Shape" value={v.kind} set={put("kind")} options={KINDS} />
        <div className="pair">
          {round ? <Size label="Diameter" unit={unit} value={v.d} set={put("d")} /> : <><Size label="Width" unit={unit} value={v.w} set={put("w")} hint="Left to right, along the grain" /><Size label="Height" unit={unit} value={v.h} set={put("h")} /></>}
          {v.kind === "ring" && <Size label="Hole" unit={unit} value={v.hole} set={put("hole")} />}
          {odd && <><Size label="Missing width" unit={unit} value={v.cw} set={put("cw")} /><Size label="Missing height" unit={unit} value={v.ch} set={put("ch")} /></>}
        </div>
        {v.kind === "bite" && <><Pick label="Which side" value={v.edge} set={put("edge")} options={[["top", "Top"], ["bottom", "Bottom"], ["left", "Left"], ["right", "Right"]]} /><div className="pair"><Size label="Width of the bite" unit={unit} value={v.cw} set={put("cw")} hint="Along that side" /><Size label="Depth of the bite" unit={unit} value={v.ch} set={put("ch")} /><Size label={v.edge === "left" || v.edge === "right" ? "Bite starts, from the bottom" : "Bite starts, from the left"} unit={unit} value={v.from} set={put("from")} /></div></>}
        {odd && <Pick label="Which corner" value={v.at} set={put("at")} options={[["tr", "Top right"], ["tl", "Top left"], ["br", "Bottom right"], ["bl", "Bottom left"]]} />}
        <p role="alert">{error}</p>
        {children}
      </div>
      <div className="preview">{shape ? <Metal shape={shape} bad={bad} say="The shape you typed" /> : <p><small>The shape appears here as you type.</small></p>}</div>
    </div>
  );
}
