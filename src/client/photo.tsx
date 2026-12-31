"use client";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { measure, type Tape } from "@/engine/camera";
import type { Drawing } from "@/engine/contour";
import type { Pt } from "@/engine/geom";
import { type Grey, PAPER, snap, unbend } from "@/engine/photo";
import { parseSize, size, type Unit } from "@/product/units";
import { Metal } from "@/ui/metal";
import { type Mat, SavePiece } from "./rack";
import { send } from "./send";
import { Pick, Size } from "./size";

type Shot = { url: string; blob: Blob; width: number; height: number; grey: Grey; zoom35?: number };
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", letter = (i: number) => LETTERS[i % 26] + (i > 25 ? Math.floor(i / 26) : "");

/** The lens as a 35 mm figure, if the phone wrote it in the photo. */
function zoomOf(b: DataView): number | undefined {
  try {
    if (b.getUint16(0) !== 0xffd8) return;
    for (let at = 2; at < b.byteLength - 12;) {
      const mark = b.getUint16(at), len = b.getUint16(at + 2);
      if (mark === 0xffe1 && b.getUint32(at + 4) === 0x45786966) {
        const t = at + 10, le = b.getUint16(t) === 0x4949, look = (dir: number, tag: number) => { const n = b.getUint16(t + dir, le); for (let i = 0; i < n; i++) { const e = t + dir + 2 + i * 12; if (b.getUint16(e, le) === tag) return b.getUint16(e + 2, le) === 3 ? b.getUint16(e + 8, le) : b.getUint32(e + 8, le); } };
        const sub = look(b.getUint32(t + 4, le), 0x8769), z = sub ? look(sub, 0xa405) : undefined; return z && z > 9 && z < 300 ? z : undefined;
      }
      if (mark >> 8 !== 0xff || mark === 0xffda) return; at += 2 + len;
    }
  } catch { /* a photo without this data is fine */ }
}
async function open(f: File): Promise<Shot> {
  let bmp: ImageBitmap; try { bmp = await createImageBitmap(f); } catch { throw new Error("This browser can't open that photo. Use a JPEG or PNG. On an iPhone, choose Most Compatible under Camera, Formats."); }
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const px = g.getImageData(0, 0, c.width, c.height).data, data = new Float32Array(c.width * c.height); for (let i = 0; i < data.length; i++) data[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
  const blob = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("The photo could not be read."))), "image/jpeg", 0.85));
  return { url: URL.createObjectURL(blob), blob, width: c.width, height: c.height, grey: { data, width: c.width, height: c.height }, zoom35: zoomOf(new DataView(await f.slice(0, 200000).arrayBuffer())) };
}

/** From a phone photo with a sheet of paper on the metal to an outline in true size. */
export function PhotoPiece({ unit, mats }: { unit: Unit; mats: Mat[] }) {
  const [shot, setShot] = useState<Shot | null>(null), [error, setError] = useState(""), [kind, setKind] = useState<keyof typeof PAPER>(unit === "in" ? "letter" : "a4");
  const [paper, setPaper] = useState<Pt[]>([]), [piece, setPiece] = useState<Pt[]>([]), [bend, setBend] = useState(0), [fixed, setFixed] = useState(false), [tape, setTape] = useState({ side: "0", text: "" }), [busy, setBusy] = useState("");
  const box = useRef<HTMLDivElement>(null), [held, setHeld] = useState<[0 | 1, number] | null>(null);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  const stage = paper.length < 4 ? 0 : 1, sets = [paper, piece] as const, change = (s: 0 | 1, f: (p: Pt[]) => Pt[]) => (s ? setPiece(f) : setPaper(f));
  const at = (e: PointerEvent): Pt => { const r = box.current!.getBoundingClientRect(); return [Math.max(0, Math.min(shot!.width, (e.clientX - r.left) / r.width * shot!.width)), Math.max(0, Math.min(shot!.height, (e.clientY - r.top) / r.height * shot!.height))]; };
  const down = (e: PointerEvent) => {
    if (!shot) return; const dot = (e.target as HTMLElement).closest<HTMLElement>(".dot"); let who: [0 | 1, number];
    if (dot) who = [Number(dot.dataset.s) as 0 | 1, Number(dot.dataset.i)]; else { if (stage === 1 && piece.length >= 60) return; who = [stage, sets[stage].length]; change(stage, p => [...p, at(e)]); setFixed(false); }
    setHeld(who); box.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => { if (held) { const p = at(e); change(held[0], l => l.map((q, i) => (i === held[1] ? p : q))); } };
  const find = () => { if (!shot) return; setBusy("Finding the edges"); setTimeout(() => { const r = snap(shot.grey, [paper, piece], Math.max(8, Math.round(shot.width / 90))); setPaper(r.seen[0]); setPiece(r.seen[1]); setBend(r.bend); setFixed(true); setBusy(""); }, 30); };
  const tapeMm = parseSize(tape.text, unit);
  const got = useMemo(() => {
    if (!shot || paper.length < 4 || piece.length < 3) return null;
    try {
      const f = (l: Pt[]) => l.map(p => unbend(p, bend, shot)), a = f(paper), b = f(piece), run = (t: Tape[]) => measure(a, b, PAPER[kind], shot, t), free = run([]), i = Number(tape.side), len = (p: Pt[]) => p.map((q, j) => Math.hypot(q[0] - p[(j + 1) % p.length][0], q[1] - p[(j + 1) % p.length][1]));
      // a tape that disagrees with the photo means one of them is wrong, so it doesn't bend the drawing
      const clash = !!tapeMm && i < b.length && Math.abs(tapeMm - len(free.points)[i]) > Math.max(6, tapeMm * 0.015), use = tapeMm && i < b.length && !clash ? run([{ from: b[i], to: b[(i + 1) % b.length], mm: tapeMm }]) : free;
      const pts = use.points, area = pts.reduce((s, p, j) => { const q = pts[(j + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), outer = (area < 0 ? [...pts].reverse() : pts).map(([x, y]) => [x, y, 0] as [number, number, number]);
      return { clash, shape: { outer, holes: [] } as Drawing, pts, sides: len(pts), first: len(free.points), off: free.off * 2000 / Math.max(shot.width, shot.height) };
    } catch (e) { return { error: (e as Error).message } as { error: string }; }
  }, [shot, paper, piece, bend, kind, tape.side, tapeMm]);
  const ok = got && !("error" in got) ? got : null, miss = ok && tapeMm ? tapeMm - ok.first[Number(tape.side)] : 0;
  const reset = () => { setPaper([]); setPiece([]); setBend(0); setFixed(false); setTape({ side: "0", text: "" }); };
  const zoom = held && sets[held[0]][held[1]];
  return (
    <div className="stack">
      {!shot && <><ol><li>Lay the piece flat. Put a plain sheet of printer paper flat on it.</li><li>Take one photo from above with the whole piece in view. A little angle is fine. Don&apos;t crop it and don&apos;t use the wide lens.</li><li>Tap the four corners of the paper, then the corners of the piece.</li></ol></>}
      <div className="row end">
        <p className="field"><label htmlFor="photo">{shot ? "Another photo" : "Photo of the piece"}</label><input id="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setError(""); setBusy("Opening the photo"); try { const s = await open(f); reset(); setShot(s); } catch (x) { setError((x as Error).message); } setBusy(""); }} /></p>
        <Pick label="Paper on the piece" value={kind} set={k => setKind(k as keyof typeof PAPER)} options={[["letter", "Letter, 8 1/2 x 11 in"], ["ledger", "Ledger, 11 x 17 in"], ["a4", "A4"], ["a3", "A3"]]} />
      </div>
      <p role="status">{busy}</p><p role="alert">{error}</p>
      {shot && <>
        <p aria-live="polite"><b>{paper.length < 4 ? `Tap the paper's corners. ${4 - paper.length} to go.` : piece.length < 3 ? "Now tap the corners of the piece, one after another around the edge." : fixed ? "Edges found. Drag any point that is off." : "Go all the way round. For a curve, tap every few inches. Then find the edges."}</b></p>
        <div className="row"><button type="button" className={piece.length >= 3 && !fixed ? "go" : ""} disabled={piece.length < 3 || !!busy} onClick={find}>Find the edges</button><button type="button" disabled={!paper.length} onClick={() => { setFixed(false); if (piece.length) setPiece(p => p.slice(0, -1)); else setPaper(p => p.slice(0, -1)); }}>Remove last point</button><button type="button" className="plain" onClick={() => change(stage, p => [...p, [shot.width / 2 + p.length * 20, shot.height / 2]])}>Add a point to move with the arrow keys</button></div>
        <div className="shot" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.url} alt="Your photo, with the points you marked" width={shot.width} height={shot.height} draggable={false} />
          <svg viewBox={`0 0 ${shot.width} ${shot.height}`} aria-hidden="true">{[[paper, "#f2c21a"], [piece, "#ffffff"]].map(([p, c]) => <g key={c as string}><polygon points={(p as Pt[]).join(" ")} fill="none" stroke="#171c36" strokeWidth={5} vectorEffect="non-scaling-stroke" /><polygon points={(p as Pt[]).join(" ")} fill="none" stroke={c as string} strokeWidth={2.5} vectorEffect="non-scaling-stroke" /></g>)}</svg>
          {sets.map((l, s) => l.map((p, i) => <button key={`${s}-${i}`} type="button" className={`dot ${s ? "" : "paper"}`} data-s={s} data-i={i} style={{ left: `${p[0] / shot.width * 100}%`, top: `${p[1] / shot.height * 100}%` }} aria-label={`${s ? "Piece" : "Paper"} corner ${s ? letter(i) : i + 1}. Arrow keys move it, Delete removes it.`}
            onKeyDown={e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); const k = e.shiftKey ? 20 : 2; change(s as 0 | 1, q => q.map((r, j) => (j === i ? [r[0] + d[0] * k, r[1] + d[1] * k] : r))); } if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); change(s as 0 | 1, q => q.filter((_, j) => j !== i)); } }} />))}
          {zoom && <div className="loupe" aria-hidden="true" style={{ left: `calc(${zoom[0] / shot.width * 100}% - 4rem)`, top: zoom[1] / shot.height < 0.3 ? `calc(${zoom[1] / shot.height * 100}% + 3rem)` : `calc(${zoom[1] / shot.height * 100}% - 11rem)`, backgroundImage: `url(${shot.url})`, backgroundSize: `${shot.width * 1.5}px`, backgroundPosition: `calc(4rem - 3px - ${zoom[0] * 1.5}px) calc(4rem - 3px - ${zoom[1] * 1.5}px)` }} />}
        </div>
      </>}
      {got && "error" in got && <p className="fault">{got.error}</p>}
      {ok && <section className="two" aria-label="Check the sizes">
        <div className="preview"><Metal shape={ok.shape} say={`Outline with ${ok.pts.length} corners`} /></div>
        <div><h2>Check the sizes</h2>
          {ok.off > 6 && <p className="fault">The yellow points don&apos;t fit a flat sheet of this paper. Check them, and the paper size.</p>}
          <table><tbody>{ok.sides.map((s, i) => <tr key={i}><th scope="row">{letter(i)} to {letter((i + 1) % ok.sides.length)}</th><td className="num">{size(Math.round(s / (unit === "in" ? 1.5875 : 1)) * (unit === "in" ? 1.5875 : 1), unit)}</td></tr>)}</tbody></table>
          <p>Measure one long side with a tape before you save. The drawing then follows your tape.</p>
          <div className="pair"><Pick label="Side" value={tape.side} set={side => setTape({ ...tape, side })} options={ok.sides.map((_, i) => [String(i), `${letter(i)} to ${letter((i + 1) % ok.sides.length)}`])} /><Size label="By tape" unit={unit} value={tape.text} set={text => setTape({ ...tape, text })} /></div>
          {ok.clash ? <p className="fault">The photo said {size(ok.first[Number(tape.side)], unit === "in" ? "in" : "mm")}, which is {size(Math.abs(miss), unit)} off your tape. Check the points, the paper size and the side, or take another photo. You can save when they agree.</p> : tapeMm ? <p>The photo was within {size(Math.max(Math.abs(miss), unit === "in" ? 1.6 : 1), unit)} of your tape.</p> : null}
        </div></section>}
      {ok && !ok.clash && <SavePiece shape={ok.shape} mats={mats} origin="photo" qty={false} more={async () => { const f = new FormData(); f.append("file", new File([shot!.blob], "piece.jpg", { type: "image/jpeg" })); return { photo_id: (await send<{ file: { id: string } }>("/api/files", f)).file.id }; }} />}
    </div>
  );
}
