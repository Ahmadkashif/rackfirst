import type { WallPiece } from "@/site/wall";
/** One piece from the sample rack, bare or with its layout. Real shapes and real layouts. */
export const Leaning = ({ piece: p, full = false, only, say }: { piece: WallPiece; full?: boolean; only?: "back"; say?: string }) => {
  return <svg className="metal owned" viewBox={`-2 -2 ${p.w + 4} ${p.h + 4}`} {...(say ? { role: "img", "aria-label": say } : { "aria-hidden": true })}>
    {only !== "back" && <path className="plate" d={p.plate} fillRule="evenodd" />}{(full || only) && p.back.map((d, i) => <path key={i} className="back" d={d} fillRule="evenodd" />)}
    {only !== "back" && p.bad.map((d, i) => <path key={i} className="bad" d={d} />)}{full && p.parts.map((d, i) => <path key={i} className="part" d={d} fillRule="evenodd" />)}</svg>;
};
/** A row of pieces standing on the shelf, all to one scale. `mm` is the width that fills the row. */
export const Shelf = ({ pieces, mm, tags = false }: { pieces: WallPiece[]; mm: number; tags?: boolean }) => (
  <div className="shelfrow" aria-hidden="true"><div>{pieces.map((p, i) => <span key={i} style={{ width: `${p.w / mm * 100}%` }}><Leaning piece={p} />{tags && <b>{p.code}</b>}</span>)}</div></div>
);
