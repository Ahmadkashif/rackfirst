"use client";
import { Door } from "@/ui/door";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Door><h1>Something went wrong</h1><p>Your saved work is safe.</p><button type="button" className="go" onClick={reset}>Try again</button></Door>;
}
