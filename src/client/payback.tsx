"use client";
import { useState } from "react";
/** How many months one saved sheet pays for. Plain division on the visitor's own price. */
export function Payback({ plans }: { plans: { name: string; monthly: number }[] }) {
  const [text, setText] = useState("610"), v = Number(text.replace(/[$,\s]/g, "")), ok = Number.isFinite(v) && v > 0 && v < 1e6;
  return (
    <div className="payback"><label className="field">What did your last full sheet cost?<span className="money"><span aria-hidden="true">$</span><input inputMode="decimal" value={text} onChange={e => setText(e.target.value)} /></span></label>
      <div role="status">{ok ? <><p>One sheet you don&apos;t buy pays for:</p><ul>{plans.map(p => { const m = v / p.monthly; return <li key={p.name}><b>{m < 1 ? "less than a month" : `${Math.floor(m)} ${Math.floor(m) === 1 ? "month" : "months"}`}</b> of {p.name}</li>; })}</ul></> : <p>Type a price in dollars, such as 610.</p>}</div>
    </div>
  );
}
