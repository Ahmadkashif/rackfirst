import type { Metadata } from "next";
import Link from "next/link";
import { DrawnPiece } from "@/client/drawing";
import { PhotoPiece } from "@/client/photo";
import { ListPieces, TypedPiece } from "@/client/rack";
import { materials, shopOf } from "@/product/store";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Add pieces" };
const WAYS = [["sizes", "Type sizes"], ["photo", "From a photo"], ["list", "Paste a list"], ["drawing", "From a DXF"]] as const;
export default async function Page({ searchParams }: PageProps<"/app/rack/add">) {
  const ws = await pageWorkspace(), { by = "sizes" } = await searchParams, { unit } = shopOf(ws.data), mats = materials(ws.data).map(({ id, name }) => ({ id, name }));
  return (
    <>
      <p className="crumb"><Link className="back-link" href="/app/rack">Back to the rack</Link></p>
      <h1>Add pieces to the rack</h1>
      <nav className="tabs" aria-label="How to add">{WAYS.map(([k, t]) => <Link key={k} className="quiet" href={`/app/rack/add?by=${k}`} aria-current={by === k ? "page" : undefined}>{t}</Link>)}</nav>
      {by === "list" ? <ListPieces unit={unit} /> : !mats.length ? <div className="empty"><p>Add a material first, so that the piece can be matched to parts.</p><Link className="go" href="/app/shop">Add a material</Link></div> : by === "photo" ? <PhotoPiece unit={unit} mats={mats} /> : by === "drawing" ? <DrawnPiece unit={unit} mats={mats} /> : <TypedPiece unit={unit} mats={mats} />}
    </>
  );
}
