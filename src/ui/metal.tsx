import type { Drawing } from "@/engine/contour";
import { path, sizeOf } from "@/engine/shapes";
import { shown, type Named } from "@/engine/ticket";

type Cut = { cut: [number, number][]; shape: Drawing };
/**
 * Every drawing of metal in the product. Metal from the rack is blue, new sheet is grey, parts are scribed on it
 * with a bright line, and what goes back on the rack is yellow.
 */
export function Metal({ shape, parts = [], bad = [], leftovers = [], fresh = false, say, numbers = true, className = "", style }: {
  shape: Drawing; parts?: Named[]; bad?: Drawing[]; leftovers?: Cut[]; fresh?: boolean; say: string; numbers?: boolean; className?: string; style?: React.CSSProperties;
}) {
  const { w, h } = sizeOf(shape), up = (x: number, y: number): [number, number] => [x, h - y], d = (g: Drawing) => path(g, up, true), pad = Math.max(w, h) * 0.012 + 1, s = parts.length ? shown(parts) : { parts: [], kinds: [] };
  return (
    <svg className={`metal ${fresh ? "fresh" : "owned"} ${className}`} viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`} {...(say ? { role: "img", "aria-label": say } : { "aria-hidden": true })} style={style}>
      <path className="plate" d={d(shape)} fillRule="evenodd" />
      {leftovers.map((l, i) => <path key={i} className="back" d={d(l.shape)} fillRule="evenodd" />)}
      {bad.map((b, i) => <path key={i} className="bad" d={d(b)} />)}
      {s.parts.map(p => <path key={p.key} className="part" d={d(p.drawing)} fillRule="evenodd" />)}
      {numbers && s.parts.map(p => { const [x, y] = up(p.label[0], p.label[1]), z = Math.min(p.label[2] * 1.05, Math.max(w, h) * 0.045); return <text key={p.key} x={x} y={y + z * 0.35} fontSize={z} textAnchor="middle" aria-hidden="true">{p.no}</text>; })}
      {leftovers.map((l, i) => l.cut.length > 1 && <polyline key={i} className="split" points={l.cut.map(([x, y]) => up(x, y).join(",")).join(" ")} />)}
    </svg>
  );
}
/** A small picture of one part. */
export function Part({ shape, say, className = "" }: { shape: Drawing; say?: string; className?: string }) {
  const { w, h } = sizeOf(shape), pad = Math.max(w, h) * 0.04, m = Math.max(w, h);
  return <svg className={`one ${className}`} viewBox={`${w / 2 - m / 2 - pad} ${h / 2 - m / 2 - pad} ${m + 2 * pad} ${m + 2 * pad}`} {...(say ? { role: "img", "aria-label": say } : { "aria-hidden": true })}><path d={path(shape, (x, y) => [x, h - y], true)} fillRule="evenodd" /></svg>;
}
