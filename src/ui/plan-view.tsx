import Link from "next/link";
import { Keep, PlanButton } from "@/client/plan";
import { blocked } from "@/product/cut";
import { layoutsOf, type LayoutData, type LayoutRow, type PlanRow, type PlanSummary, shopOf } from "@/product/store";
import { money, sizes } from "@/product/units";
import { sizeOf } from "@/engine/shapes";
import { db } from "@/server/db";
import type { Workspace } from "@/server/workspace";
import { Metal } from "./metal";
import { When } from "@/ui/when";

const s = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export function PlanView({ ws, plan, latest }: { ws: Workspace; plan: PlanRow; latest: boolean }) {
  const { unit } = shopOf(ws.data), sum = JSON.parse(plan.result!) as PlanSummary, cur = (JSON.parse(plan.input) as { currency: string }).currency, all = layoutsOf(ws.data, plan.id);
  const buys = sum.groups.flatMap(g => g.buy.map(b => ({ ...b, name: g.name }))), count = buys.reduce((t, b) => t + b.qty, 0), without = sum.groups.every(g => g.sheetsWithoutRack !== null) ? sum.groups.reduce((t, g) => t + g.sheetsWithoutRack!, 0) : null, priced = buys.every(b => b.price > 0) && (sum.costWithoutRack ?? 1) > 0;
  const since = latest ? (db().prepare("select count(*) n from audit where workspace_id = ? and at > ? and (action like 'part.%' or action like 'piece.%' or action like 'job.%' or action like 'material.%' or action = 'settings.changed')").get(ws.id, plan.created_at) as { n: number }).n : 0;
  const cut = all.filter(l => l.status === "cut").length, group = (src: "rack" | "sheet") => all.filter(l => l.source === src);
  const missing = sum.missing.reduce((t, m) => t + m.qty, 0);
  return (
    <>
      <div className="answer">
        <div>
          <h1>{count === 0 ? (missing ? "Nothing to buy for the parts that fit" : "Nothing to buy. The rack covers it all.") : priced ? `Buy ${s(count, "sheet")} for ${money(sum.cost, cur)}` : `Buy ${s(count, "sheet")}`}</h1>
          <p>{sum.onRack} of {s(sum.total, "part")} {sum.onRack === 1 ? "comes" : "come"} off the rack.{without !== null && (priced && sum.costWithoutRack! > sum.cost ? ` From new sheet only, the same parts would take ${s(without, "sheet")} for ${money(sum.costWithoutRack!, cur)}. That is ${money(sum.costWithoutRack! - sum.cost, cur)} more.` : !priced && without > count ? ` From new sheet only, the same parts would take ${s(without, "sheet")}.` : "")}</p>
          <p><small>Plan {plan.number}, made <When ws={ws} at={plan.created_at} /> by {plan.made_by}{cut > 0 && `. ${cut} of ${s(all.length, "layout")} cut`}. {priced ? "Money is at the sheet prices you entered." : <><Link href="/app/shop">Add your sheet prices</Link> to see this in money.</>}</small></p>
        </div>
        <div className="acts">
          {latest && <PlanButton>Plan again</PlanButton>}
          {all.length > 0 && <a className="quiet" href={`/api/plans/${plan.id}/file?what=tickets`}>Print cut tickets</a>}
          {all.length > 0 && <a className="quiet" href={`/api/plans/${plan.id}/file?what=dxf`}>Download DXF files</a>}
        </div>
      </div>
      {since > 0 && <p className="notice stop" style={{ marginBottom: "1.5rem" }}>{s(since, "change")} to parts, prices or the rack since this plan. Plan again to include {since === 1 ? "it" : "them"}.</p>}
      {sum.missing.length > 0 && <section className="block fault"><h2>{s(missing, "part")} not placed</h2><ul>{sum.missing.map((m, i) => <li key={i}>{m.qty} x {sum.names[m.id]}: {m.why === "too big" ? "too big for your sheets and pieces" : "no room on the rack, and no sheet size is entered for this material"}. {m.why !== "too big" && <Link href="/app/shop">Add a sheet size</Link>}</li>)}</ul></section>}
      {buys.length > 0 && <section aria-labelledby="buy">
        <h2 id="buy">Order list</h2>
        <div className="scroll"><table><thead><tr><th>Material</th><th>Sheet</th><th className="num">Quantity</th>{priced && <th className="num">Total</th>}</tr></thead>
          <tbody>{buys.map((b, i) => <tr key={i}><td>{b.name}</td><td>{sizes(b.width, b.height, unit)}</td><td className="num">{b.qty}</td>{priced && <td className="num">{money(b.qty * b.price, cur)}</td>}</tr>)}</tbody></table></div>
        <p className="row"><a href={`/api/plans/${plan.id}/file?what=order`}>Order list as PDF</a><a href={`/api/plans/${plan.id}/file?what=csv`}>as CSV</a></p>
      </section>}
      {(["rack", "sheet"] as const).map(src => group(src).length > 0 && <section key={src} aria-labelledby={src}>
        <h2 id={src}>{src === "rack" ? `Cut from the rack: ${s(group(src).length, "piece")}` : `Cut from new sheet: ${group(src).length}`}</h2>
        {src === "rack" && <ul className="key"><li><i />Metal you own</li><li><i className="y" />Goes back on the rack</li>{group(src).some(l => JSON.parse(l.data).bad.length) && <li><i className="b" />Bad area</li>}</ul>}
        <ul className="layouts">{group(src).map(l => <Card key={l.id} l={l} ws={ws} latest={latest} unit={unit} />)}</ul>
      </section>)}
    </>
  );
}
function Card({ l, ws, latest, unit }: { l: LayoutRow; ws: Workspace; latest: boolean; unit: "in" | "mm" }) {
  const d = JSON.parse(l.data) as LayoutData, z = sizeOf(d.shape), why = blocked(ws.data, l), done = l.status === "cut";
  return (
    <li className={done ? "was" : ""}>
      <Link className="pic" href={`/app/layouts/${l.id}`} tabIndex={-1} aria-hidden="true"><Metal shape={d.shape} bad={d.bad} parts={d.parts} leftovers={done ? [] : d.leftovers} fresh={l.source === "sheet"} say="" /></Link>
      <h3><Link href={`/app/layouts/${l.id}`}>{d.code ?? `New sheet, layout ${l.number}`}</Link></h3>
      <p>{d.material}, {sizes(z.w, z.h, unit)}. {s(d.parts.length, "part")}.{d.location && ` ${d.location}.`}{done && <> <b>Cut</b> by {l.cut_by}.</>}</p>
      {!done && why && <p className="fault">{why}</p>}
      {!done && !why && latest && <Keep id={l.id} kept={!!l.kept} />}
    </li>
  );
}
