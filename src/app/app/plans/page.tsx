import type { Metadata } from "next";
import Link from "next/link";
import { money } from "@/product/units";
import type { PlanRow, PlanSummary } from "@/product/store";
import { pageWorkspace } from "@/server/page";
import { When } from "@/ui/when";

export const metadata: Metadata = { title: "Earlier plans" };
export default async function Page() {
  const ws = await pageWorkspace(), plans = ws.data.list<PlanRow>("plan", { order: "number", desc: true, limit: 200 });
  return (
    <>
      <h1>Plans</h1>
      {plans.length === 0 ? <div className="empty"><p>No plans yet. <Link href="/app">Go to this week</Link> to make the first one.</p></div> : <div className="scroll"><table><thead><tr><th>Plan</th><th>Made</th><th>By</th><th className="num">Parts off the rack</th><th className="num">New metal</th></tr></thead>
        <tbody>{plans.map(p => { const r = p.result ? (JSON.parse(p.result) as PlanSummary) : null, cur = (JSON.parse(p.input) as { currency: string }).currency; return <tr key={p.id}><td>{r ? <Link href={`/app/plans/${p.id}`}>Plan {p.number}</Link> : `Plan ${p.number}`}</td><td><When ws={ws} at={p.created_at} /></td><td>{p.made_by}</td>{r ? <><td className="num">{r.onRack} of {r.total}</td><td className="num">{money(r.cost, cur)}</td></> : <td colSpan={2} className="num">{p.status === "running" ? "Being made" : p.status === "cancelled" ? "Cancelled" : "Failed"}</td>}</tr>; })}</tbody></table></div>}
    </>
  );
}
