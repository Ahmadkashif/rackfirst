"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { send } from "./send";

export function PlanButton({ children, big }: { children: string; big?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), router = useRouter();
  return (
    <div className={big ? "big" : ""}>
      <button type="button" className="go" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await send("/api/plans"); router.push("/app"); router.refresh(); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{children}</button>
      <p role="alert">{error}</p>
    </div>
  );
}

/** Follows a plan that is being made. */
export function Progress({ id }: { id: string }) {
  const [p, setP] = useState({ done: 0, text: "Starting" }), [error, setError] = useState(""), [stopping, setStopping] = useState(false), router = useRouter(), alive = useRef(true);
  useEffect(() => {
    alive.current = true; let t: ReturnType<typeof setTimeout>, misses = 0;
    const look = async () => {
      try {
        const res = await fetch(`/api/plans/${id}`), { plan } = await res.json(); misses = 0; if (!alive.current) return;
        if (plan?.status !== "running") { router.refresh(); return; }
        setP(plan.progress ?? { done: 0, text: "Starting" }); setError("");
      } catch { if (++misses > 3) setError("The server can't be reached. The plan goes on, and this page keeps trying."); }
      t = setTimeout(look, 700);
    };
    void look(); return () => { alive.current = false; clearTimeout(t); };
  }, [id, router]);
  const stop = async (how: string) => { setStopping(true); try { await send(`/api/plans/${id}`, { stop: how }, "PATCH"); if (how === "cancel") router.refresh(); } catch (e) { setError((e as Error).message); setStopping(false); } };
  const n = Math.round(Math.min(0.99, p.done) * 100);
  return (
    <section className="stack">
      <h1>Fitting your parts onto the rack</h1>
      <div className="meter" role="progressbar" aria-label="Plan" aria-valuenow={n} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${n}%` }} /></div>
      <p>{p.text}. You can leave this page and come back.</p>
      <div className="row"><button type="button" disabled={stopping} onClick={() => stop("enough")}>Use the best plan so far</button><button type="button" className="plain" disabled={stopping} onClick={() => stop("cancel")}>Cancel</button></div>
      <p role="alert">{error}</p>
    </section>
  );
}

export function Keep({ id, kept }: { id: string; kept: boolean }) {
  const [on, setOn] = useState(kept), [error, setError] = useState("");
  return <><label className="tick"><input type="checkbox" checked={on} onChange={async e => { const v = e.target.checked; setOn(v); setError(""); try { await send(`/api/layouts/${id}`, { do: "keep", kept: v }, "PATCH"); } catch (x) { setOn(!v); setError((x as Error).message); } }} />Keep this layout when I plan again</label><p role="alert">{error}</p></>;
}

export function CutForm({ id, leftovers, fromRack, location, heat }: { id: string; leftovers: string[]; fromRack: boolean; location: string; heat: string }) {
  const [keep, setKeep] = useState(leftovers.map((_, i) => i)), [loc, setLoc] = useState(location), [num, setNum] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), router = useRouter();
  return (
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); setError(""); try { await send(`/api/layouts/${id}`, { do: "cut", keep, location: loc, heat: num }, "PATCH"); router.refresh(); } catch (x) { setError((x as Error).message); } setBusy(false); }}>
      {leftovers.length > 0 && <fieldset><legend>What goes back on the rack</legend>
        {leftovers.map((t, i) => <label key={i} className="tick"><input type="checkbox" checked={keep.includes(i)} onChange={e => setKeep(e.target.checked ? [...keep, i] : keep.filter(k => k !== i))} />{t[0].toUpperCase() + t.slice(1)}</label>)}
      </fieldset>}
      {keep.length > 0 && <div className="pair">
        <p className="field"><label htmlFor="loc">Where it goes</label><input id="loc" value={loc} maxLength={80} onChange={e => setLoc(e.target.value)} placeholder="Rack A, slot 2" /></p>
        {!heat && !fromRack && <p className="field"><label htmlFor="heat">Heat number</label><input id="heat" placeholder="If you track it" value={num} maxLength={80} onChange={e => setNum(e.target.value)} /></p>}
      </div>}
      {leftovers.length === 0 && <p>What is left of this piece is below your smallest useful size, so nothing goes back.</p>}
      <p role="alert" data-part="error">{error}</p>
      <button type="submit" disabled={busy}>Mark as cut</button>
    </form>
  );
}
