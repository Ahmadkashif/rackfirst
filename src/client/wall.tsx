"use client";
import { useEffect, useState } from "react";
import type { WallPiece } from "@/site/wall";

/** Real pieces and real layouts, made by the engine for the sample shop. The parts are scribed on once, piece by piece. */
export function Wall({ pieces, bare, full }: { pieces: WallPiece[]; bare: string; full: string }) {
  const [on, setOn] = useState(false), top = Math.max(...pieces.map(p => p.w));
  useEffect(() => { const t = setTimeout(() => setOn(true), 1100); return () => clearTimeout(t); }, []);
  return (
    <div className={`wall ${on ? "on" : ""}`}>
      <ul aria-label="Leftover pieces standing on a rack, with this week's parts laid out on them">
        {pieces.map((p, i) => <li key={p.code} style={{ flex: `${p.w} 1 0`, maxWidth: `${p.w / top * 21}rem` }}>
          <svg className="metal owned" viewBox={`-2 -2 ${p.w + 4} ${p.h + 4}`} aria-hidden="true"><path className="plate" d={p.plate} fillRule="evenodd" />{p.back.map((d, j) => <path key={j} className="back" d={d} fillRule="evenodd" style={{ transitionDelay: `${i * 160 + 300}ms` }} />)}{p.bad.map((d, j) => <path key={j} className="bad" d={d} />)}{p.parts.map((d, j) => <path key={j} className="part" d={d} fillRule="evenodd" style={{ transitionDelay: `${i * 160 + j * 25}ms` }} />)}</svg>
        </li>)}
      </ul>
      <div className="ledge" />
      <div className="say"><p><b>{on ? full : bare}</b></p><button type="button" onClick={() => setOn(!on)}>{on ? "Show the bare rack" : "Fit this week's parts"}</button></div>
    </div>
  );
}
