import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Payback } from "@/client/payback";
import { wall } from "@/site/wall";
import { Shelf } from "@/ui/leaning";
export const metadata: Metadata = { title: "Pricing", description: "One price for the whole shop: $19 or $39 a month after a 30-day trial.", alternates: { canonical: "/pricing" } };
const FOR: Record<string, string> = { bench: "For a small shop with one rack.", shop: "For a full wall and several people using it." };
const RACK = { bench: [[2, 1, 4]], shop: [[0, 3, 5, 1], [4, 2, 1, 0], [5, 0, 3, 2]] } as Record<string, number[][]>;
export default function Page() {
  return <><div className="wrap opening"><h1>One price for the shop</h1><p className="lead">Try everything for {product.trialDays} days with up to {product.trial.limits.pieces} pieces and {product.trial.limits.members} people. No card.</p></div>
    <div className="wrap plans">{product.plans.map(p => <section key={p.id} aria-labelledby={p.id}><div className="racks">{RACK[p.id].map((r, i) => <Shelf key={i} pieces={r.map(k => wall[k])} mm={p.id === "bench" ? 4600 : 6400} />)}</div>
      <h2 id={p.id}>{p.name}</h2><p className="cost">${p.monthly}<small> a month</small></p><p>{FOR[p.id]}</p><ul><li>Up to {p.limits.pieces.toLocaleString("en-US")} pieces on the rack</li><li>{p.limits.members} people</li><li>Plans, tickets, DXF files and labels are not counted</li></ul><Link className="go" href="/sign-up" prefetch={false}>Start free</Link></section>)}</div>
    <section className="band grey"><div className="wrap split-row"><div><h2>Will it pay for itself?</h2><p>Only if it saves you sheet. If your rack is nearly empty, or you only cut from full sheet, you don&apos;t need this.</p></div><Payback plans={product.plans.map(p => ({ name: p.name, monthly: p.monthly }))} /></div></section>
    <section className="band"><div className="wrap split-row top"><div><h2>When the trial ends</h2><p>You can still read, print and export everything. To make new plans or change the rack, choose a plan. We don&apos;t delete your rack because a trial ended.</p></div>
    <div><h2>Stopping</h2><p>Cancel in your workspace at any time. It runs to the end of the month you paid for. Download everything in one file before you go.</p></div></div></section></>;
}
