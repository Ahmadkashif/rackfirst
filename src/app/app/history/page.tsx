import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { When } from "@/ui/when";

export const metadata: Metadata = { title: "History" };
const WORDS: Record<string, string> = { "workspace.zone": "changed the time zone to", "layout.cut": "marked as cut", "layout.uncut": "undid the cut of", "layout.kept": "kept the layout on", "layout.freed": "no longer keeps the layout on", "piece.added": "put on the rack:", "piece.changed": "changed", "piece.scrapped": "scrapped", "piece.restored": "put back on the rack:", "piece.held": "held back", "piece.released": "released", "piece.deleted": "deleted", "job.added": "added the job", "job.changed": "changed the job", "job.deleted": "deleted the job", "part.added": "added parts to", "part.changed": "changed the part", "part.deleted": "deleted the part", "material.added": "added the material", "material.changed": "changed the material", "material.deleted": "deleted the material", "settings.changed": "changed", "plan.started": "started", "workspace.created": "created", "workspace.renamed": "renamed", "workspace.exported": "exported", "member.invited": "invited", "member.joined": "joined", "member.left": "left", "member.role": "changed the role of", "invitation.cancelled": "cancelled the invitation of", "file.added": "added the photo", "file.deleted": "deleted the photo", "plan.cancelled": "cancelled" };
/** Only what is different, as "qty 4, was 2". */
function changes(before: string | null, after: string | null) {
  if (!after) return ""; let a: unknown, b: unknown; try { a = JSON.parse(after); b = JSON.parse(before ?? "{}"); } catch { return before ? `${after}. It was: ${before}` : after; }
  if (typeof a !== "object" || !a) return String(a); const was = (b ?? {}) as Record<string, unknown>, say = (v: unknown) => (v === true || v === 1 ? "yes" : v === false || v === 0 ? "no" : v === "" || v === null || v === undefined ? "empty" : typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v));
  return Object.entries(a).filter(([k, v]) => !k.endsWith("_id") && say(v) !== say(was[k])).map(([k, v]) => `${k.replace("_", " ")} ${say(v)}${k in was ? `, was ${say(was[k])}` : ""}`).join("; ");
}
export default async function Page() {
  const ws = await pageWorkspace();
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes. The full record is in the export on the workspace page.</p>
      <ul className="log">{history(ws.id, { count: 200 }).map(h => { const more = changes(h.before, h.after); return <li key={h.id}><When ws={ws} at={h.at} /><span>{h.user_name} {WORDS[h.action] ?? h.action.replace(".", " ")} {h.subject}{more && <><br /><small>{more}</small></>}</span></li>; })}</ul>
    </>
  );
}
