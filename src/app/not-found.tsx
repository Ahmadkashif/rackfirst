import Link from "next/link";
import { Door } from "@/ui/door";
export default function NotFound() {
  return <Door><h1>This page does not exist</h1><p>The address may be old, or the item was deleted.</p><p><Link href="/app">Go to this week</Link> or <Link href="/">to the home page</Link></p></Door>;
}
