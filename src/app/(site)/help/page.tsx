import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Help", description: "Adding pieces, photos, DXF files, grain, labels, planning and cutting in Rackfirst.", alternates: { canonical: "/help" } };
const Q: [string, [string, string][]][] = [
  ["The rack", [
    ["How do I type sizes?", "The way you write them: 12 1/2, 3/16, 4' 6\", or 300 mm. A number alone is in the units of your shop."],
    ["What goes in a pasted list?", "One piece on each line: material, width, height, quantity, place, heat number. A first line with column names is fine, and then the order doesn't matter. Lines that can't be read are shown to you before anything is saved."],
    ["Which way does the grain run on a piece?", "Always left to right on the drawing. When you add a piece, give the size along the grain as its width."],
    ["How do I keep a piece out of the plan?", "Open it and press Hold back from planning."],
  ]],
  ["Photos", [
    ["What makes a good photo?", "Stand over the piece and get all of it in one picture, with some floor around it. Use the normal lens, not the wide one. Lay the paper flat in the middle, not at the edge. Don't crop the picture first."],
    ["The app says the paper doesn't fit.", "Check that the four yellow points are on the corners of the paper and that you chose the right paper size."],
    ["Can I use it for curved edges?", "Yes. Tap every few inches along the curve. The outline runs straight between your taps, so more taps follow the curve closer."],
  ]],
  ["Jobs and drawings", [
    ["Which files can I load?", "DXF files saved as text (ASCII), from any version. Lines, arcs, circles, polylines, ellipses, splines and blocks are read. Text and dimensions are left out."],
    ["The size is wrong by 25 times.", "The file doesn't say if it is in inches or millimetres. Open Units and layers under the file name and pick the other one."],
    ["A shape is missing.", "Its outline is probably open, or on a layer that is switched off. The notes under the file say what was left out and why."],
    ["What does grain do?", "A part with grain is only turned by half a turn, so its grain stays in line with the metal. Other parts can take any angle."],
  ]],
  ["Planning and cutting", [
    ["How long does a plan take?", "Usually under a minute. You can stop early and use the best plan so far."],
    ["I like some layouts but not all.", "Tick Keep this layout on the good ones and plan again. The rest is fitted anew."],
    ["What are the layers in the DXF?", "PIECE is the outline of the metal. PARTS_INSIDE and PARTS_OUTSIDE are the cuts. SEPARATING_CUT is the line that frees the leftover. BAD_AREA is what to stay away from."],
    ["Is the kerf in the lines?", "No. The lines are the finished edges of the parts. The gap you set leaves room for the kerf, and your cutting program adds it."],
    ["I marked the wrong layout as cut.", "Open it and press Undo. If its leftover was already used, undo that layout first."],
  ]],
];
export default function Page() {
  return <div className="wrap opening"><h1>Help</h1><p className="lead">Can&apos;t find it here? <Link href="/contact">Ask us</Link>.</p><div className="topics">{Q.map(([t, l]) => <section key={t}><h2>{t}</h2>{l.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>)}</div></div>;
}
