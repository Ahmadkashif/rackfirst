import type { Metadata } from "next";
import Link from "next/link";
import { MaterialForm, ShopForm } from "@/client/shop";
import { materials, shopOf } from "@/product/store";
import { money, sizes } from "@/product/units";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Materials and settings" };
export default async function Page() {
  const ws = await pageWorkspace(), shop = shopOf(ws.data), mats = materials(ws.data);
  return (
    <>
      <h1>Materials and settings</h1>
      <div className="two">
        <div>
          {mats.length > 0 && <section aria-labelledby="mats"><h2 id="mats">Your materials</h2>{mats.map(m => <details key={m.id + JSON.stringify(m.sheets)} className="block" style={{ marginBottom: "0.75rem" }}><summary>{m.name}<small> {m.sheets.map(s => `${sizes(s.width, s.height, shop.unit)}${s.price ? ` at ${money(s.price, shop.currency)}` : ""}`).join(", ") || " No sheet sizes"}</small></summary><MaterialForm unit={shop.unit} currency={shop.currency} material={m} /></details>)}<p><Link href="/app/rack/add">Add pieces to the rack</Link></p></section>}
          <section className="block" aria-labelledby="new"><h2 id="new">{mats.length ? "Add another material" : "Add your first material"}</h2><p>One entry for each grade and thickness. Parts are only placed on the same material.</p><MaterialForm unit={shop.unit} currency={shop.currency} /></section>
        </div>
        <section className="block" aria-labelledby="set"><h2 id="set">How you cut</h2><ShopForm key={shop.unit} shop={shop} /></section>
      </div>
    </>
  );
}
