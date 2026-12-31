import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What Rackfirst keeps, why, and how to take it out or delete it.", alternates: { canonical: "/privacy" } };
// DRAFT: a lawyer must review this page before launch. See STATUS.md.
export default function Page() {
  return <div className="wrap text"><h1>Privacy</h1><p>This page says what Rackfirst keeps about you and your shop, and what you can do about it.</p>
    <h2>What we keep</h2><ul><li>Your name, email address and a scrambled form of your password.</li><li>What your shop puts in: materials, prices, pieces, photos, jobs, part outlines and plans.</li><li>A history of who changed what, so that your team can trace it.</li><li>For each sign-in, the network address and the kind of browser. This helps to stop break-ins.</li><li>What you write on the contact page.</li></ul>
    <p>DXF files and lists are read and then dropped. Only the outlines and sizes stay.</p>
    <h2>Why</h2><p>To do the job you signed up for, to keep accounts safe and to answer you. We don&apos;t sell your data, show ads, or use tracking on this site. There is one kind of cookie, and it keeps you signed in.</p>
    <h2>Who else sees it</h2><p>The people you invite to your workspace. The companies that host the service and send its email. If you pay, Stripe handles the card. We never see the card number.</p>
    <h2>How long</h2><p>Until you delete it. Deleting a workspace removes its pieces, jobs, plans and photos. Deleting your account also removes every workspace where you are the only person. Backups can hold a copy for a limited time after that. A sample shop is deleted after 24 hours.</p>
    <h2>Your choices</h2><p>You can download everything in your workspace and everything we hold about you, correct it, and delete it, all from the app. For anything else, <Link href="/contact">write to us</Link>.</p></div>;
}
