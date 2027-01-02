import type { Metadata } from "next";
import Link from "next/link";
import { JobForm } from "@/client/jobs";
import { jobs } from "@/product/store";
import { pageWorkspace } from "@/server/page";
import { When } from "@/ui/when";

export const metadata: Metadata = { title: "Jobs" };
export default async function Page() {
  const ws = await pageWorkspace(), list = jobs(ws.id);
  return (
    <>
      <h1>Jobs</h1>
      <div className="two">
        <div>{list.length === 0 ? <div className="empty"><p>No jobs yet. Add the first one, then load its drawings.</p></div> : <ul className="jobs">{list.map(j => <li key={j.id}><div><h2><Link href={`/app/jobs/${j.id}`}>{j.name}</Link></h2><p>{[j.customer, j.hold ? "on hold" : ""].filter(Boolean).join(", ")}</p></div><p>{j.due ? <>Due <When ws={ws} at={j.due} day /></> : "No date"}</p><div><p>{j.qty === 0 ? "No parts yet" : j.done === j.qty ? "All cut" : `${j.done} of ${j.qty} cut`}</p>{j.qty > 0 && <div className="meter" aria-hidden="true"><i style={{ width: `${j.done / j.qty * 100}%` }} /></div>}</div></li>)}</ul>}</div>
        <section className="block" aria-labelledby="new"><h2 id="new">New job</h2><JobForm /></section>
      </div>
    </>
  );
}
