"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav() {
  const at = usePathname(), on = (p: string) => (p === "/app" ? at === "/app" || /^\/app\/(plans|layouts)/.test(at) : at.startsWith(p));
  return <nav aria-label="Main">{[["/app", "This week"], ["/app/rack", "Rack"], ["/app/jobs", "Jobs"]].map(([p, t]) => <Link key={p} href={p} aria-current={on(p) ? "page" : undefined}>{t}</Link>)}</nav>;
}
