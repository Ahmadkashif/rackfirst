import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Bench } from "@/client/bench";
import { Wall } from "@/client/wall";
import { wall } from "@/site/wall";
import { Shelf } from "@/ui/leaning";
import { PhotoPicture } from "@/ui/photo-picture";

const TESTED: [string, number, boolean][] = [["New sheet only", 19, false], ["The rack by tape, each part as a box", 14, false], ["Rackfirst", 11, true]];
export const metadata: Metadata = { alternates: { canonical: "/" } };
export default function Home() {
  return (
    <>
      <noscript><style>{".wall .part,.wall .back{opacity:1!important}"}</style></noscript>
      <section className="hero" aria-labelledby="top">
        <div className="wrap">
          <div className="pitch"><h1 id="top">Use up the rack. Then buy sheet.</h1>
          <p className="lead">Rackfirst fits this week&apos;s sheet metal parts onto the leftover pieces leaning against your wall, odd shapes and all. Then it tells you what is really left to buy.</p>
          <div className="row"><Link className="go" href="/sign-up" prefetch={false}>Start free for 30 days</Link><Do path="/api/sample" then="/app">Look around a sample shop</Do></div></div>
          <Bench />
        </div>
      </section>
      <section className="band onshelf" aria-labelledby="why"><div className="wrap split-row top">
        <h2 id="why">The metal is there. Checking it takes too long.</h2>
        <div><p>Somewhere on your rack is a piece that would do. But it is an L, the size isn&apos;t written on it, and the job starts at seven. So you order a full sheet, and the rack gets fuller.</p><p>Most nesting programs work on one job and the sheet you tell them to use. Rackfirst takes every open job and every piece you own in the same material, and tries them against each other in one go.</p></div>
      </div>
        <Wall pieces={wall} bare="Some of the 13 leftovers in our sample shop." full="66 of the week's 71 parts fit on the sample rack. It buys 1 sheet, not 3." />
      </section>
      <section className="band grey" aria-labelledby="photo"><div className="wrap split-row wideright">
        <div><h2 id="photo">Odd pieces go in with one photo</h2><p>Put a sheet of printer paper on the piece and take a picture. Tap the corners. The paper gives the scale, so the outline comes out in inches, even from an angle.</p><p>Check one side with your tape before you save. For plain pieces, type the size or paste your list.</p><p><Link href="/method" prefetch={false}>How close the photo gets</Link></p></div>
        <PhotoPicture />
      </div></section>
      <section className="band" aria-labelledby="money"><div className="wrap">
        <h2 id="money">The answer is a shopping list</h2><p className="lead">You see what to order, and what the same parts would have cost from new sheet alone, at the prices you pay.</p>
        <table className="bill"><caption>The sample shop&apos;s week. The shop is made up. The fitting is done by the program.</caption><thead><tr><th scope="col">Material</th><th scope="col">New sheet only</th><th scope="col">Rack first</th></tr></thead><tbody>
          <tr><th scope="row">A36 steel 3/16</th><td><i className="sheet" />1 sheet, $385</td><td>Nothing to buy</td></tr><tr><th scope="row">304 stainless 11 ga</th><td><i className="sheet" />1 sheet, $610</td><td>Nothing to buy</td></tr><tr><th scope="row">5052 aluminum 1/8</th><td><i className="sheet" />1 sheet, $295</td><td><i className="sheet" />1 sheet, $295</td></tr></tbody>
          <tfoot><tr><th scope="row">To buy</th><td>$1,290</td><td>$295</td></tr></tfoot></table>
      </div></section>
      <section className="band dark" aria-labelledby="beside"><div className="wrap split-row wideright">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ticket" src="/ticket.webp" width={816} height={840} loading="lazy" alt="A printed cut ticket: the piece with its parts numbered, a parts list, and the cut that saves the leftover" />
        <div><h2 id="beside">Keep the cutting program you have</h2><p>Each layout comes out as a DXF with the piece&apos;s outline, the parts, and the cut that saves the leftover. Open it in the program that runs your laser, plasma or waterjet.</p><p>The operator gets a cut ticket on paper. When the piece is cut, press one button. The parts count as done, and what is left goes back on the rack with a new label.</p><p><Link href="/how-it-works" prefetch={false}>See the whole week, step by step</Link></p></div>
      </div></section>
      <section className="band" aria-labelledby="tested"><div className="wrap">
        <h2 id="tested">Tested against a careful person with a tape</h2>
        <dl className="count">{TESTED.map(([name, n, what]) => <div key={name} className={what ? "ours" : ""}><dt>{name}</dt><dd><b>{n} sheets</b><span aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className="sheet" />)}</span></dd></div>)}</dl>
        <p>New sheets needed in six test weeks. The part shapes are public, and the rack of 16 pieces is made up. Your rack and your parts will give other numbers. <Link href="/method" prefetch={false}>How we measured, and where it falls short</Link></p>
      </div></section>
      <section className="band grey last" aria-labelledby="start"><div className="wrap split-row top">
        <h2 id="start">Start with five big pieces</h2>
        <div><p>It takes about as long as measuring them. The trial runs 30 days and needs no card. After that it costs $19 or $39 a month for the whole shop.</p>
        <div className="row"><Link className="go" href="/sign-up" prefetch={false}>Start free for 30 days</Link><Link className="quiet" href="/pricing" prefetch={false}>See pricing</Link></div></div>
      </div><Shelf pieces={[wall[2], wall[4], wall[0], wall[3], wall[5]]} mm={7300} tags /></section>
    </>
  );
}
