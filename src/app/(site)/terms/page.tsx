import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Terms", description: "The agreement between you and Rackfirst.", alternates: { canonical: "/terms" } };
// DRAFT: a lawyer must review this page before launch. See STATUS.md.
export default function Page() {
  return <div className="wrap text"><h1>Terms</h1><p>By making an account you agree to this.</p>
    <h2>What you get</h2><p>Rackfirst suggests how to lay out parts on metal you own or buy. You decide what is cut. Check the size, the material and the drawing before you cut, above all for pieces that were added from a photo.</p>
    <h2>Your data</h2><p>What you put in stays yours. We use it only to run the service for you. You can take it out at any time.</p>
    <h2>Your part</h2><p>Keep your password to yourself. Only upload drawings and photos you are allowed to use. Don&apos;t try to break the service or get at another shop&apos;s data.</p>
    <h2>Paying</h2><p>The trial is free. Paid plans run by the month and renew until you cancel. When you cancel, the plan runs to the end of the month you paid for.</p>
    <h2>When something goes wrong</h2><p>We work to keep the service running and the layouts right, but we can&apos;t promise that it never fails. As far as the law allows, we are not liable for metal, time or profit lost through a layout, and in any case not for more than you paid in the last 12 months.</p>
    <h2>Ending</h2><p>You can stop at any time. We may close an account that breaks these terms. We will tell you first where we can, and let you take your data out.</p>
    <h2>Changes</h2><p>If we change these terms in a way that matters, we tell you by email at least 30 days before. Questions? <Link href="/contact">Write to us</Link>.</p></div>;
}
