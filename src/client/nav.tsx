"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav() {
  const at = usePathname(), on = (p: string) => (p === "/app" ? at === "/app" || /^\/app\/(plans|layouts)/.test(at) : at.startsWith(p));
  return <nav aria-label="Main">{[["/app", "This week"], ["/app/rack", "Rack"], ["/app/jobs", "Jobs"]].map(([p, t]) => <Link key={p} href={p} aria-current={on(p) ? "page" : undefined}>{t}</Link>)}</nav>;
}
/** A date and time in the reader's own time zone. */
export function When({ at, day = false }: { at: string; day?: boolean }) {
  const d = new Date(at.length === 10 ? `${at}T12:00:00` : at);
  return <time dateTime={at} suppressHydrationWarning>{d.toLocaleString("en-US", day ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>;
}
