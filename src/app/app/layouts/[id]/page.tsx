import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { CutForm, Keep } from "@/client/plan";
import { toRegion } from "@/engine/contour";
import { withoutStrips } from "@/engine/leftover";
import { sizeOf } from "@/engine/shapes";
import { cutWords, shown } from "@/engine/ticket";
import { blocked } from "@/product/cut";
import { latestPlan, type LayoutData, type LayoutRow, type Piece, type PlanRow, shopOf } from "@/product/store";
import { shapeSize, size, sizes } from "@/product/units";
import { pageWorkspace } from "@/server/page";
import { Metal } from "@/ui/metal";
import { When } from "@/ui/when";

export const metadata: Metadata = { title: "Layout" };
export default async function Page({ params }: PageProps<"/app/layouts/[id]">) {
  const ws = await pageWorkspace(), l = ws.data.find<LayoutRow>("layout", (await params).id); if (!l) notFound();
  const plan = ws.data.get<PlanRow>("plan", l.plan_id), latest = latestPlan(ws.data)?.id === plan.id, d = JSON.parse(l.data) as LayoutData, { unit, min_width } = shopOf(ws.data), z = sizeOf(d.shape), { kinds } = shown(d.parts), why = blocked(ws.data, l), done = l.status === "cut";
  const made = (JSON.parse(l.made) as string[]).map(id => ws.data.find<Piece>("piece", id)).filter(p => !!p), say = d.leftovers.map(q => { const s = sizeOf(q.shape); return shapeSize(s.w, s.h, q.area, unit, withoutStrips(toRegion(q.shape), min_width)); });
  return (
    <>
      <p className="crumb"><Link className="back-link" href={latest ? "/app" : `/app/plans/${plan.id}`}>Back to plan {plan.number}</Link></p>
      <h1>{d.title}</h1>
      <div className="two">
        <div>
          <Metal shape={d.shape} bad={d.bad} parts={d.parts} leftovers={d.leftovers} fresh={l.source === "sheet"} say={`${d.title}, ${sizes(z.w, z.h, unit)}, with ${d.parts.length} parts: ${kinds.map(k => `${k.count} of ${k.name}`).join(", ")}`} />
          <p style={{ marginTop: "0.75rem" }}><small>Seen from above. The grain runs left to right.</small></p>
          <div className="scroll"><table><thead><tr><th>No.</th><th>Part</th><th>Job</th><th>Size</th><th className="num">Quantity</th></tr></thead><tbody>{kinds.map(k => <tr key={k.id}><td><b>{k.no}</b></td><td>{k.name}</td><td>{k.job}</td><td>{sizes(k.w, k.h, unit)}</td><td className="num">{k.count}</td></tr>)}</tbody></table></div>
        </div>
        <div>
          <section><dl className="facts"><dt>Material</dt><dd>{d.material}</dd><dt>Size</dt><dd>{sizes(z.w, z.h, unit)}</dd>{d.location && <><dt>Where</dt><dd>{d.location}</dd></>}{d.heat && <><dt>Heat</dt><dd>{d.heat}</dd></>}<dt>Used</dt><dd>{Math.round(d.share * 100)}% of the {l.source === "rack" ? "piece" : "sheet"}</dd></dl>
            <div className="row"><a className="quiet" href={`/api/layouts/${l.id}/file?what=ticket`}>Print cut ticket</a><a className="quiet" href={`/api/layouts/${l.id}/file?what=dxf`}>Download DXF</a></div></section>
          {d.leftovers.length > 0 && !done && <section><h2>The cut that saves the leftover</h2><ul>{d.leftovers.map((q, i) => <li key={i}>{cutWords(q.cut, v => size(v, unit))}. It frees this piece: {say[i]}.</li>)}</ul></section>}
          <section className="block">
            {done ? <>
              <h2>Cut</h2><p>{l.cut_by}, <When ws={ws} at={l.cut_at!} /></p>
              {made.length > 0 && <><p>Back on the rack: {made.map((p, i) => <span key={p.id}>{i > 0 && ", "}<Link href={`/app/rack/${p.id}`}>{p.code}</Link></span>)}</p><p><a className="quiet" href={`/api/labels?codes=${made.map(p => p.code).join(",")}`}>Print {made.length === 1 ? "its label" : "the labels"}</a></p></>}
              <Do path={`/api/layouts/${l.id}`} method="PATCH" body={{ do: "undo" }} confirm="Put the piece and its parts back as they were?">Undo</Do>
            </> : why ? <><h2>This can&apos;t be cut as planned</h2><p>{why}</p><p><Link href="/app">Plan again</Link></p></> : <>
              <h2>When it is cut</h2><CutForm id={l.id} leftovers={say} fromRack={l.source === "rack"} location={d.location} heat={d.heat} />
              {latest && <Keep id={l.id} kept={!!l.kept} />}
            </>}
          </section>
        </div>
      </div>
    </>
  );
}
