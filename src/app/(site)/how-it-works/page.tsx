import type { Metadata } from "next";
import Link from "next/link";
import { build, type Typed } from "@/engine/shapes";
import { wall } from "@/site/wall";
import { Leaning } from "@/ui/leaning";
import { Part } from "@/ui/metal";
export const metadata: Metadata = { title: "How it works", description: "One week in Rackfirst: put the leftovers on the rack, load the jobs, plan, print the tickets, and put what is left back.", alternates: { canonical: "/how-it-works" } };
const STEPS: [string, string[]][] = [
  ["Put your leftovers on the rack", ["Name your materials the way you say them, such as 3/16 A36. Then add pieces. Type a rectangle, an L, a triangle or a round. Paste a list from a spreadsheet. Or take a photo with a sheet of paper on the metal and tap the corners.", "Each piece gets a code. Print its label on a sheet of stickers or a label printer. Scan it with a phone and the piece opens. Mark rust or a dent, and no part will be placed there."]],
  ["Add the week's jobs", ["Load DXF drawings or type the sizes of simple parts. Say how many, in which material, and whether the grain matters. Rackfirst shows each outline with its size, so a drawing in the wrong units is easy to spot."]],
  ["Plan the week", ["Every open part is tried on every matching piece, at different angles, inside notches and in the holes of bigger parts. The rack is filled first. New sheet is used only for what doesn't fit.", "Every layout is checked by a second, separate piece of code for overlaps, gaps, edges, bad areas and grain before you see it."]],
  ["Order what is missing", ["You get an order list with sheet sizes, quantities and cost at your prices, as a PDF or CSV. Next to it stands what new sheet alone would have cost."]],
  ["Cut", ["Print the cut tickets and download the DXF files. The outline of the leftover is in the file on its own layer, so you can line it up on the table."]],
  ["Put back what is left", ["Mark the layout as cut. The piece leaves the rack and its parts count as done. If what remains is worth keeping, it goes back with its true shape, a new code and the same heat number. Pressed it by mistake? Undo it."]],
];
const sizes: [Typed, string, string][] = [[{ kind: "corner", w: 11, h: 9, cw: 7.5, ch: 6.5, at: "tr" }, "28 x Tread bracket", "11\" x 9\""], [{ kind: "ring", d: 14, hole: 7 }, "4 x Foot ring", "14\" x 14\""], [{ kind: "slant", w: 30, h: 24, cw: 12, ch: 12, at: "tr" }, "2 x Guard side", "30\" x 24\""], [{ kind: "rect", w: 34, h: 20 }, "3 x Cover panel", "34\" x 20\""]];
const PICTURES = [
  <div key="1" className="show rackpic"><Leaning piece={wall[2]} say="A leftover plate with a slanted corner and a rusty patch marked in red" /><p className="tag"><b>R-0003</b>Steel 3/16, 52&quot; x 36&quot;<br />Rack A, slot 2. Heat SAMPLE-4508</p></div>,
  <div key="2" className="show parts">{sizes.map(([t, name, size]) => <figure key={name}><Part shape={build(t)} /><figcaption><b>{name}</b>{size}</figcaption></figure>)}</div>,
  <div key="3" className="show rackpic"><Leaning piece={wall[3]} full say="The same kind of plate, with a round bite out of its top, filled with 15 parts at different angles" /></div>,
  <div key="4" className="show slip"><p><b>To order</b></p><p className="item">1 x Aluminum 1/8, 96&quot; x 48&quot;</p><p>$295. From new sheet alone: $1,290</p></div>,
  // eslint-disable-next-line @next/next/no-img-element
  <div key="5" className="show"><img className="ticket" src="/ticket.webp" width={816} height={840} loading="lazy" alt="A printed cut ticket with numbered parts" /></div>,
  <div key="6" className="show rackpic"><Leaning piece={wall[2]} only="back" say="What is left of the plate, in yellow, back on the shelf" /><p className="tag"><b>R-0015</b>Left of R-0003<br />Same heat, SAMPLE-4508</p></div>,
];
export default function Page() {
  return <><div className="wrap opening"><h1>One week with Rackfirst</h1><p className="lead">The first week takes the longest, because the rack is not in yet. You don&apos;t need all of it. Start with the biggest pieces.</p></div>
    <ol className="week">{STEPS.map(([t, ps], i) => <li key={t}><div className="wrap"><div className="words"><h2>{t}</h2>{ps.map(p => <p key={p}>{p}</p>)}</div>{PICTURES[i]}</div></li>)}</ol>
    <section className="band grey"><div className="wrap split-row top"><h2>What it doesn&apos;t do</h2><div><p>Rackfirst doesn&apos;t write machine code. It has no lead-ins, bevels or common-line cutting, and it doesn&apos;t nest bar or tube. Your cutting program does the cutting. Rackfirst decides what to cut from what.</p><p className="row"><Link className="go" href="/sign-up" prefetch={false}>Start free for 30 days</Link></p></div></div></section></>;
}
