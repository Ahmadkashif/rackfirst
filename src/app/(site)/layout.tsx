import Link from "next/link";
import type { ReactNode } from "react";
import { SiteMenu } from "@/client/site-menu";
import { Logo } from "@/ui/logo";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <a href="#main" className="skip">Skip to content</a>
      <header><Link href="/" prefetch={false} aria-label="Rackfirst, home page"><Logo /></Link>
        <nav aria-label="Main" className="wide"><Link href="/how-it-works" prefetch={false}>How it works</Link><Link href="/pricing" prefetch={false}>Pricing</Link><Link href="/method" prefetch={false}>Method</Link><Link href="/help" prefetch={false}>Help</Link><Link href="/sign-in" prefetch={false}>Sign in</Link></nav>
        <nav aria-label="Main" className="narrow"><Link href="/sign-in" prefetch={false}>Sign in</Link><SiteMenu><Link href="/how-it-works" prefetch={false}>How it works</Link><Link href="/pricing" prefetch={false}>Pricing</Link><Link href="/method" prefetch={false}>Method</Link><Link href="/help" prefetch={false}>Help</Link></SiteMenu></nav></header>
      <main id="main">{children}</main>
      <footer><div className="wrap"><div><Logo /><p>Fits this week&apos;s parts on the metal you already own. A person checks every layout before cutting.</p></div><nav aria-label="More pages"><Link href="/how-it-works" prefetch={false}>How it works</Link><Link href="/pricing" prefetch={false}>Pricing</Link><Link href="/method" prefetch={false}>How we measure</Link><Link href="/help" prefetch={false}>Help</Link><Link href="/contact" prefetch={false}>Contact</Link><Link href="/privacy" prefetch={false}>Privacy</Link><Link href="/terms" prefetch={false}>Terms</Link></nav></div></footer>
    </div>
  );
}
