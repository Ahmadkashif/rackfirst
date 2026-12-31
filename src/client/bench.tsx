"use client";
import { useEffect, useRef, useState } from "react";
import type { Fit } from "@/site/fit";
import first from "@/site/first.json";

const W = 64, H = 44, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(v)));
/** A leftover the visitor can change. Each time the corner is let go, the real engine fits the job again, in a worker in this browser. */
export function Bench() {
  const [cut, setCut] = useState({ cw: first.cw, ch: first.ch }), [got, setGot] = useState<Fit>(first), [busy, setBusy] = useState(false), [held, setHeld] = useState(false), [fault, setFault] = useState(false);
  const svg = useRef<SVGSVGElement>(null), worker = useRef<Worker | null>(null), n = useRef(0), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => { worker.current?.terminate(); clearTimeout(wait.current); }, []);
  const same = got.cw === cut.cw && got.ch === cut.ch;
  const run = (c: { cw: number; ch: number }) => {
    if (got.cw === c.cw && got.ch === c.ch && !busy) return;
    setBusy(true); setFault(false);
    if (!worker.current) {
      const w = worker.current = new Worker(new URL("../site/fit-worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Fit & { n: number }>) => { if (e.data.n === n.current) { setGot(e.data); setBusy(false); } }; w.onerror = () => { setBusy(false); setFault(true); };
    }
    worker.current.postMessage([++n.current, c.cw, c.ch]);
  };
  const at = (e: React.PointerEvent) => { const m = svg.current!.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return { cw: clamp(W - p.x, 6, 54), ch: clamp(p.y, 4, 36) }; };
  const key = (e: React.KeyboardEvent) => { const s = e.shiftKey ? 6 : 2, d = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (!d) return; e.preventDefault(); const c = { cw: clamp(cut.cw + d[0], 6, 54), ch: clamp(cut.ch + d[1], 4, 36) }; setCut(c); clearTimeout(wait.current); wait.current = setTimeout(() => run(c), 350); };
  const x = W - cut.cw, y = cut.ch, plate = `M0 ${H}H${W}V${y}H${x}V0H0Z`;
  return (
    <div className="bench">
      <div className="stand">
        <svg ref={svg} className="metal owned" viewBox={`-0.3 -3 ${W + 0.6} ${H + 3}`} role="img" aria-label={`A leftover plate, ${W} by ${H} inches, with a corner of ${cut.cw} by ${cut.ch} inches missing`}>
          <path className="gone" d={`M${x} 0H${W}V${y}`} /><path className="plate" d={plate} />
          {same && !held && got.back.map((d, i) => <path key={`b${i}`} className="back" d={d} />)}
          {same && !held && got.parts.map((d, i) => <path key={`${got.cw}-${got.ch}-${i}`} className="part in" d={d} fillRule="evenodd" style={{ animationDelay: `${i * 35}ms` }} />)}
          <text x={x + cut.cw / 2} y={-0.9} fontSize="2.1" textAnchor="middle" aria-hidden="true">{cut.cw}&quot; gone</text>
        </svg>
        <button type="button" className="grip" style={{ left: `${(x + 0.3) / (W + 0.6) * 100}%`, top: `${(y + 3) / (H + 3) * 100}%` }} aria-label={`Missing corner, ${cut.cw} by ${cut.ch} inches. Move it with the arrow keys.`} onKeyDown={key}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); }} onPointerMove={e => { if (held) setCut(at(e)); }} onPointerUp={e => { setHeld(false); const c = at(e); setCut(c); run(c); }} onPointerCancel={() => { setHeld(false); run(cut); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3" /></svg></button>
      </div>
      <div className="readout" role="status"><b>{fault ? "This browser can't run the fitting" : busy || !same ? "Fitting" : `${got.on} of ${first.total} parts fit`}</b><span>{fault ? "The sample shop shows real plans." : "Drag the corner and the program fits the job again. The plate and the job are made up."}</span></div>
    </div>
  );
}
