/** Geometry that both the screen and the printed ticket need: numbered parts, label spots and plain cut directions. */
import { flatten, mapDrawing, toRegion, type Drawing } from "./contour.ts";
import { box, circles, mover } from "./geom.ts";
import type { Spot } from "./fill.ts";

export interface Named extends Spot { name: string; job: string; shape: Drawing }
export interface Shown { key: string; no: number; name: string; job: string; drawing: Drawing; label: [x: number, y: number, r: number] }
/** Every part in its place, with one number for each kind of part. */
export function shown(parts: Named[]): { parts: Shown[]; kinds: { no: number; id: string; name: string; job: string; count: number; w: number; h: number }[] } {
  const kinds = new Map<string, { no: number; id: string; name: string; job: string; count: number; w: number; h: number; spot: [number, number, number] }>();
  const list = parts.map((p, i) => {
    let k = kinds.get(p.id);
    if (!k) { const b = box(flatten(p.shape.outer)), c = circles(toRegion(p.shape), 1)[0] ?? [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 5]; kinds.set(p.id, k = { no: kinds.size + 1, id: p.id, name: p.name, job: p.job, count: 0, w: b.x1 - b.x0, h: b.y1 - b.y0, spot: c }); }
    k.count++;
    const f = mover(p.deg, p.x, p.y, p.mirror), q = f([k.spot[0], k.spot[1]]);
    return { key: `${p.id}-${i}`, no: k.no, name: p.name, job: p.job, drawing: mapDrawing(p.shape, f, p.mirror), label: [q[0], q[1], k.spot[2]] as [number, number, number] };
  });
  return { parts: list, kinds: [...kinds.values()].map(({ spot: _, ...k }) => k) };
}
/** "Straight cut, 24" from the left edge" and the like. */
export function cutWords(cut: [number, number][], say: (mm: number) => string): string {
  if (!cut.length) return "Falls out of a part. No extra cut.";
  if (cut.length === 2) { const [a, b] = cut; return Math.abs(a[0] - b[0]) < 0.01 ? `Straight cut from bottom to top, ${say(a[0])} from the left` : `Straight cut from side to side, ${say(a[1])} from the bottom`; }
  return `Two cuts that meet ${say(cut[1][0])} from the left and ${say(cut[1][1])} from the bottom`;
}
