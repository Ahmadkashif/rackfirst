import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";

/** The frame of every page before the app: the form on the left, a scribed blue plate on the right. */
export function Door({ children }: { children: ReactNode }) {
  return (
    <div className="door">
      <main id="main"><Link href="/" className="logo-link" aria-label="Rackfirst, home page"><Logo /></Link>{children}</main>
      <aside aria-hidden="true">
        <svg viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice">
          <path d="M80 820V150H430V420H720V820ZM120 780V600L300 780ZM340 780L160 600V560H200L380 740V780ZM120 520V190H390V300H230V520ZM270 520V340H390V520Z" />
          <path d="M560 620m-120 0a120 120 0 1 0 240 0a120 120 0 1 0 -240 0M560 620m-62 0a62 62 0 1 0 124 0a62 62 0 1 0 -124 0M560 522m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M560 718m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M462 620m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M658 620m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
          <path d="M155 230h200M155 260h200M140 610v0M145 750m-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M330 370v120" strokeDasharray="8 6" />
        </svg>
      </aside>
    </div>
  );
}
