"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "./send";

type J = { id?: string; name: string; customer: string; due: string | null };
export function JobForm({ job }: { job?: J }) {
  const [v, setV] = useState({ name: job?.name ?? "", customer: job?.customer ?? "", due: job?.due ?? "" }), [error, setError] = useState(""), [say, setSay] = useState(""), [busy, setBusy] = useState(false), router = useRouter(), put = (k: string) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  return (
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); setError(""); setSay(""); try { const body = { ...v, due: v.due || null }, r = await send<{ job: { id: string } }>(job ? `/api/jobs/${job.id}` : "/api/jobs", body, job ? "PATCH" : "POST"); if (!job) { router.push(`/app/jobs/${r.job.id}`); return; } setSay("Saved."); router.refresh(); } catch (x) { setError((x as Error).message); } setBusy(false); }}>
      <p className="field"><label htmlFor="j-name">Job</label><input id="j-name" value={v.name} required maxLength={120} onChange={put("name")} placeholder="2241 stair, 14 treads" /></p>
      <div className="pair"><p className="field"><label htmlFor="j-cust">Customer, if you like</label><input id="j-cust" value={v.customer} maxLength={120} onChange={put("customer")} /></p><p className="field"><label htmlFor="j-due">Due</label><input id="j-due" type="date" value={v.due} onChange={put("due")} /></p></div>
      <p role="alert" data-part="error">{error}</p><p role="status">{say}</p><button type="submit" disabled={busy}>{job ? "Save" : "Add job"}</button>
    </form>
  );
}
