import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Piece } from "@/product/store";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Find a piece" };
/** Where the code on a label leads. */
export default async function Page({ searchParams }: PageProps<"/app/find">) {
  const ws = await pageWorkspace(), { code } = await searchParams, p = typeof code === "string" ? ws.data.list<Piece>("piece", { where: { code }, limit: 1 })[0] : undefined;
  if (p) redirect(`/app/rack/${p.id}`);
  return <><h1>No piece with this code</h1><p>It may have been deleted, or belong to another workspace.</p><p><Link href="/app/rack">Go to the rack</Link></p></>;
}
