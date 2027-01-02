import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { BadAreas, EditPiece } from "@/client/rack";
import { toRegion } from "@/engine/contour";
import { withoutStrips } from "@/engine/leftover";
import { sizeOf } from "@/engine/shapes";
import { type LayoutRow, materials, type Piece, shopOf } from "@/product/store";
import { area, coreWords, sizes } from "@/product/units";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";
import { When } from "@/ui/when";

export const metadata: Metadata = { title: "Piece" };
const FROM = { typed: "Typed sizes", photo: "A photo", list: "A list", drawing: "A DXF file", cut: "Left over from a layout" };
export default async function Page({ params }: PageProps<"/app/rack/[id]">) {
  const ws = await pageWorkspace(), p = ws.data.find<Piece>("piece", (await params).id); if (!p) notFound();
  const shape = JSON.parse(p.shape), s = sizeOf(shape), { unit, min_width } = shopOf(ws.data), core = withoutStrips(toRegion(shape), min_width), used = db().prepare("select id from layout where workspace_id = ? and piece_id = ? and status = 'cut'").get(ws.id, p.id) as Pick<LayoutRow, "id"> | undefined, url = `/api/pieces/${p.id}`;
  return (
    <>
      <p className="crumb"><Link className="back-link" href="/app/rack">Back to the rack</Link></p>
      <h1>{p.code}{p.status === "used" ? ", cut" : p.status === "scrapped" ? ", scrapped" : p.hold ? ", on hold" : ""}</h1>
      <div className="two">
        <div><BadAreas id={p.id} shape={shape} bad={JSON.parse(p.bad)} unit={unit} locked={p.status !== "rack"} />
          {p.photo_id && <details><summary>The photo</summary>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/api/files/${p.photo_id}`} alt={`Photo of ${p.code}`} loading="lazy" /></details>}</div>
        <div>
          <section><dl className="facts"><dt>Size</dt><dd>{sizes(s.w, s.h, unit)}{core && ` overall, ${coreWords(core, unit)}`}</dd><dt>Area</dt><dd>{area(p.area, unit)}</dd><dt>Came from</dt><dd>{p.from_layout ? <Link href={`/app/layouts/${p.from_layout}`}>{FROM[p.origin]}</Link> : FROM[p.origin]}</dd><dt>Added</dt><dd><When ws={ws} at={p.created_at} /></dd></dl>
            {p.status === "rack" && <div className="row"><a className="quiet" href={`/api/labels?codes=${p.code}`}>Print label</a><a href={`/api/labels?codes=${p.code}&on=roll`}>For a label printer, 4 x 2 in</a></div>}</section>
          {p.status === "used" ? <p>This piece was cut. {used && <Link href={`/app/layouts/${used.id}`}>See the layout</Link>}</p> : <>
            <section className="block"><h2>Details</h2><EditPiece piece={p} mats={materials(ws.data).map(({ id, name }) => ({ id, name }))} /></section>
            <section className="stack">
              {p.status === "rack" && <div>{p.hold ? <Do path={url} method="PATCH" body={{ hold: false }}>Release for planning</Do> : <Do path={url} method="PATCH" body={{ hold: true }}>Hold back from planning</Do>}</div>}
              <div>{p.status === "rack" ? <Do path={url} method="PATCH" body={{ status: "scrapped" }} confirm={`Take ${p.code} off the rack as scrap?`} then="/app/rack">Scrap it</Do> : <Do path={url} method="PATCH" body={{ status: "rack" }}>Put back on the rack</Do>}</div>
              <div><Do path={url} method="DELETE" confirm={`Delete ${p.code} for good?`} then="/app/rack">Delete</Do></div>
            </section></>}
        </div>
      </div>
    </>
  );
}
