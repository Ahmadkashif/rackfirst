import type { Metadata } from "next";
import type { ReactNode } from "react";
import { preload } from "react-dom";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

export function generateMetadata(): Metadata {
  const description = "Rackfirst fits this week's sheet metal parts onto the leftover pieces you already own, odd shapes included, and tells you what is left to buy.";
  return { metadataBase: new URL(env.appUrl), title: { default: `${product.name}: use the leftover metal first`, template: `%s | ${product.name}` }, description, openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Odd pieces of leftover metal on a rack with parts laid out on them" }] }, twitter: { card: "summary_large_image" } };
}
export default function Layout({ children }: { children: ReactNode }) {
  preload("/fonts/archivo.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return <html lang="en"><body>{children}</body></html>;
}
