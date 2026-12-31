import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { AddParts, EditPart } from "@/client/drawing";
import { JobForm } from "@/client/jobs";
import { PlanButton } from "@/client/plan";
import { sizeOf } from "@/engine/shapes";
import { all, type Job, materials, type PartRow, shopOf } from "@/product/store";
import { sizes } from "@/product/units";
import { pageWorkspace } from "@/server/page";
import { Part } from "@/ui/metal";

export const metadata: Metadata = { title: "Job" };
const GRAIN = { none: "", along: "grain left to right", across: "grain bottom to top" };
export default async function Page({ params }: PageProps<"/app/jobs/[id]">) {
  const ws = await pageWorkspace(), job = ws.data.find<Job>("job", (await params).id); if (!job) notFound();
  const { unit } = shopOf(ws.data), mats = materials(ws.data).map(({ id, name }) => ({ id, name })), names = new Map(mats.map(m => [m.id, m.name])), parts = ws.data.list<PartRow>("part", { where: { job_id: job.id }, order: "created_at", ...all });
  return (
    <>
      <p className="crumb"><Link className="back-link" href="/app/jobs">Back to jobs</Link></p>
      <h1>{job.name}{job.hold ? ", on hold" : ""}</h1>
      <div className="two">
        <div>
          {parts.length > 0 && <section aria-labelledby="parts"><div className="row between"><h2 id="parts">Parts</h2>{!job.hold && parts.some(p => p.done < p.qty) && <PlanButton>Plan the week</PlanButton>}</div>
            <ul className="parts">{parts.map(p => { const d = JSON.parse(p.shape), s = sizeOf(d); return <li key={p.id}><Part shape={d} /><div className="row between"><div><h3>{p.qty} x {p.name}</h3><p>{[names.get(p.material_id), sizes(s.w, s.h, unit), GRAIN[p.grain], p.flip ? "may be flipped" : "", p.done ? `${p.done} cut` : ""].filter(Boolean).join(", ")}</p></div><Do path={`/api/parts/${p.id}`} method="DELETE" confirm={`Delete ${p.name}?`}>Delete</Do></div><EditPart part={{ id: p.id, name: p.name, qty: p.qty, done: p.done, material_id: p.material_id, grain: p.grain, flip: p.flip }} mats={mats} /></li>; })}</ul></section>}
          <section aria-labelledby="add"><h2 id="add">{parts.length ? "Add more parts" : "Add the parts of this job"}</h2>{mats.length ? <AddParts job={job.id} unit={unit} mats={mats} /> : <div className="empty"><p>Add a material first, so that parts can be matched to your rack.</p><Link className="go" href="/app/shop">Add a material</Link></div>}</section>
        </div>
        <div className="stack">
          <section className="block" aria-labelledby="job"><h2 id="job">About the job</h2><JobForm job={{ id: job.id, name: job.name, customer: job.customer, due: job.due }} /></section>
          <div>{job.hold ? <Do path={`/api/jobs/${job.id}`} method="PATCH" body={{ hold: false }}>Release for planning</Do> : <Do path={`/api/jobs/${job.id}`} method="PATCH" body={{ hold: true }}>Put on hold</Do>}</div>
          <div><Do path={`/api/jobs/${job.id}`} method="DELETE" confirm={`Delete ${job.name} and its parts?`} then="/app/jobs">Delete job</Do></div>
        </div>
      </div>
    </>
  );
}
