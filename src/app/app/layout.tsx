import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Nav } from "@/client/nav";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";
import { Logo } from "@/ui/logo";
import { When } from "@/ui/when";

export const metadata: Metadata = { robots: "noindex" };

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace(), { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="bar"><div>
        <Link href="/app" className="logo-link" aria-label="Rackfirst, this week"><Logo /></Link>
        <Nav />
        <details className="menu">
          <summary>{ws.name.length > 18 ? `${ws.name.slice(0, 17)}...` : ws.name}</summary>
          <div>
            <Link href="/app/shop">Materials and settings</Link><Link href="/app/plans">Earlier plans</Link><Link href="/app/history">History</Link><Link href="/app/settings">Workspace and people</Link>
            {!ws.sample && <Link href="/app/account">Your account</Link>}<Link href="/help">Help</Link>
            {!ws.sample && <Do path="/api/auth/sign-out" then="/">Sign out</Do>}
          </div>
        </details>
      </div></header>
      {state === "sample" && <p role="note" className="notice">This is a made-up sample shop. It is deleted after 24 hours. <Link href="/sign-up">Create an account to use your own rack</Link></p>}
      {state === "trial" && billing && <p role="note" className="notice">Free trial until <When ws={ws} at={dayOf(ws, trialEndsAt)} day />. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note" className="notice stop">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main" className="page">{children}</main>
    </>
  );
}
