import type { Metadata } from "next";
import { product } from "@config";
import { Fragment } from "react";
import { Do, InviteForm, RenameForm } from "@/client/account-forms";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";
import { standing, usage } from "@/server/plans";
import { workspacesOf } from "@/server/workspace";
import { dayOf } from "@/server/zone";
import { Zone } from "./zone";
import { When } from "@/ui/when";

export const metadata: Metadata = { title: "Workspace" };

type Person = { id: string; userId: string; name: string; email: string; role: string };
type Invitation = { id: string; email: string; role: string };

export default async function Page() {
  const ws = await pageWorkspace();
  const owner = ws.role === "owner";
  const people = db().prepare("select m.id, m.userId, u.name, u.email, m.role from member m join user u on u.id = m.userId where m.organizationId = ? order by m.createdAt").all(ws.id) as Person[];
  const waiting = db().prepare("select id, email, role from invitation where organizationId = ? and status = 'pending' and expiresAt > ? order by createdAt").all(ws.id, new Date().toISOString()) as Invitation[];
  const s = standing(ws.id);
  const others = workspacesOf(ws.userId).filter((w) => w.id !== ws.id);
  if (ws.sample) return <><h1>Workspace</h1><p>This is a sample workspace. Create an account to invite people and choose a plan.</p><Zone ws={ws} /></>;
  const NAMES: Record<string, string> = { members: "People", storageMb: "Photos, MB", pieces: "Pieces on the rack" };
  return (
    <>
      <h1>{ws.name}</h1>
      <div className="two">
        <div>
          <section aria-labelledby="people">
            <h2 id="people">People</h2>
            <ul className="jobs">{people.map((p) => (
              <li key={p.id}>
                <div><h3>{p.name}{p.userId === ws.userId && " (you)"}</h3><p>{p.email}</p></div><p>{p.role === "owner" ? "Owner" : "Member"}</p>
                {owner && p.userId !== ws.userId ? <div className="row">
                  <Do path="/api/auth/organization/update-member-role" body={{ memberId: p.id, role: p.role === "owner" ? "member" : "owner", organizationId: ws.id }}>{p.role === "owner" ? "Make member" : "Make owner"}</Do>
                  <Do path="/api/auth/organization/remove-member" body={{ memberIdOrEmail: p.id, organizationId: ws.id }} confirm={`Remove ${p.name}?`}>Remove</Do>
                </div> : <span />}
              </li>
            ))}</ul>
            <p><small>Members can do everything with the rack, jobs and plans. Owners can also invite people, choose the plan, export and delete.</small></p>
          </section>
          {owner && waiting.length > 0 && <section aria-labelledby="inv"><h2 id="inv">Invited</h2><ul className="jobs">{waiting.map((i) => (
            <li key={i.id}><div><h3>{i.email}</h3><p>Send them this link: <code>{env.appUrl}/invite/{i.id}</code></p></div><p>{i.role === "owner" ? "Owner" : "Member"}</p><Do path="/api/auth/organization/cancel-invitation" body={{ invitationId: i.id }}>Cancel</Do></li>
          ))}</ul></section>}
          {owner && <section className="block" aria-labelledby="ask"><h2 id="ask">Invite someone</h2><InviteForm /></section>}
          {others.length > 0 && <section aria-labelledby="sw"><h2 id="sw">Your other workspaces</h2><ul className="jobs">{others.map((w) => <li key={w.id}><h3>{w.name}</h3><Do path="/api/auth/organization/set-active" body={{ organizationId: w.id }} then="/app">Open</Do></li>)}</ul></section>}
        </div>
        <div>
          <section className="block" aria-labelledby="plan">
            <h2 id="plan">{s.plan.name}{s.state === "ended" && ", ended"}</h2>
            {s.state === "trial" && s.billing && <p>Until <When ws={ws} at={dayOf(ws, s.trialEndsAt)} day />.</p>}
            <dl className="facts">{usage(ws.id).map((u) => <Fragment key={u.name}><dt>{NAMES[u.name] ?? u.name}</dt><dd>{Math.ceil(u.used)} of {u.max.toLocaleString("en-US")}</dd></Fragment>)}</dl>
            {!s.billing && <p>Your free trial is running. There is nothing to pay.</p>}
            {owner && s.billing && (s.state === "paid"
              ? <Do path="/api/billing/portal" then="url">Change plan or card</Do>
              : <div className="stack">{product.plans.map((p) => <div key={p.id}><p><b>{p.name}, ${p.monthly} a month.</b> {p.limits.pieces.toLocaleString("en-US")} pieces on the rack, {p.limits.members} people.</p><Do path="/api/billing/checkout" body={{ plan: p.id }} then="url">{`Choose ${p.name}`}</Do></div>)}</div>)}
          </section>
          {owner && <section aria-labelledby="name"><h2 id="name">Name</h2><RenameForm id={ws.id} name={ws.name} /></section>}
          <Zone ws={ws} />
          {owner ? <section className="stack" aria-labelledby="data">
            <h2 id="data">Your data</h2>
            <p>One file with every piece, job, plan, photo and change.</p>
            <p><a className="quiet" href="/api/workspace/export" download>Download everything</a></p>
            <div><Do path="/api/auth/organization/delete" body={{ organizationId: ws.id }} confirm={`Delete ${ws.name} and all its data for everyone? This can't be undone.`} then="/app">Delete workspace</Do></div>
          </section> : <section><Do path="/api/auth/organization/leave" body={{ organizationId: ws.id }} confirm={`Leave ${ws.name}?`} then="/app">Leave workspace</Do></section>}
        </div>
      </div>
    </>
  );
}
