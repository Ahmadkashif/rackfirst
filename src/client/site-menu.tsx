"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
/** The menu on a phone. It closes when a page opens and with Escape. */
export function SiteMenu({ children }: { children: ReactNode }) {
  const d = useRef<HTMLDetailsElement>(null), path = usePathname();
  useEffect(() => { d.current?.removeAttribute("open"); }, [path]);
  return <details ref={d} className="menu" onKeyDown={e => { if (e.key === "Escape") { d.current?.removeAttribute("open"); d.current?.querySelector("summary")?.focus(); } }}><summary>Menu</summary><div>{children}</div></details>;
}
