import type { Metadata } from "next";
import Link from "next/link";
import { toRegion } from "@/engine/contour";
import { withoutStrips } from "@/engine/leftover";
import { sizeOf } from "@/engine/shapes";
import { all, materials, type Piece, shopOf } from "@/product/store";
import { area, coreWords, sizes } from "@/product/units";
import { pageWorkspace } from "@/server/page";
import { Metal } from "@/ui/metal";

export const metadata: Metadata = { title: "Rack" };
export default async function Page({ searchParams }: PageProps<"/app/rack">) {
  const ws = await pageWorkspace(), q = await searchParams, m = typeof q.material === "string" ? q.material : "", { unit, min_width } = shopOf(ws.data), mats = materials(ws.data);
  const every = ws.data.list<Piece>("piece", { where: { status: "rack" }, order: "area", desc: true, ...all }), list = every.filter(p => !m || p.material_id === m), names = new Map(mats.map(x => [x.id, x.name])), groups = mats.filter(x => list.some(p => p.material_id === x.id));
  // one scale for all, so that a big piece looks big
  const most = Math.max(1, ...every.map(p => { const s = sizeOf(JSON.parse(p.shape)); return Math.max(s.w, s.h * 1.2); })), scale = 300 / most;
  if (!every.length) return <><h1>Rack</h1><div className="empty"><h2>The rack is empty</h2><p>Start with the five biggest leftovers. They save the most.</p>{mats.length ? <Link className="go" href="/app/rack/add">Add pieces</Link> : <Link className="go" href="/app/shop">First add a material</Link>}</div></>;
  return (
    <>
      <div className="row between"><h1>Rack</h1><div className="row"><a className="quiet" href={`/api/labels?codes=${m ? list.map(p => p.code).join(",") : ""}`}>Print labels</a><Link className="go" href="/app/rack/add">Add pieces</Link></div></div>
      <p>{list.length} {list.length === 1 ? "piece" : "pieces"}, {area(list.reduce((t, p) => t + p.area, 0), unit)}{m && ` of ${names.get(m)}`}. All drawn to the same scale.</p>
      {mats.length > 1 && <nav className="tabs" aria-label="Material"><Link className="quiet" href="/app/rack" aria-current={!m ? "page" : undefined}>All</Link>{mats.filter(x => every.some(p => p.material_id === x.id)).map(x => <Link key={x.id} className="quiet" href={`/app/rack?material=${x.id}`} aria-current={m === x.id ? "page" : undefined}>{x.name}</Link>)}</nav>}
      {groups.map(g => <section key={g.id} aria-labelledby={g.id}><h2 id={g.id}>{g.name}</h2>
        <ul className="shelf">{list.filter(p => p.material_id === g.id).map(p => { const d = JSON.parse(p.shape), s = sizeOf(d), core = p.area < s.w * s.h * 0.999 ? withoutStrips(toRegion(d), min_width) : null; return (
          <li key={p.id} className={p.hold ? "held" : ""}><Link href={`/app/rack/${p.id}`}><Metal shape={d} bad={JSON.parse(p.bad)} say="" style={{ width: Math.max(26, s.w * scale) }} /><span className="what"><b>{p.code}</b>{sizes(s.w, s.h, unit)}{core && ` overall, ${coreWords(core, unit)}`}{p.hold ? ", on hold" : ""}</span></Link></li>); })}</ul></section>)}
    </>
  );
}
