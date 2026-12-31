import type { Metadata } from "next";
import { wall } from "@/site/wall";
import { Shelf } from "@/ui/leaning";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Rackfirst.", alternates: { canonical: "/contact" } };
export default function Page() {
  return <><div className="wrap opening split-row top"><div><h1>Write to us</h1><p className="lead">A question, a drawing that won&apos;t load, or a rack that doesn&apos;t behave. Tell us what you did and what you saw.</p></div><ContactForm /></div><Shelf pieces={[wall[4], wall[1], wall[0], wall[5], wall[2]]} mm={7300} /></>;
}
