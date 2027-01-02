import { inflateSync } from "node:zlib";

/** The words in a PDF of ours. Each font has its own numbers for letters, so every line is read with each font's table. */
export function pdfText(bytes: Uint8Array | ArrayBuffer): string {
  const raw = Buffer.from(new Uint8Array(bytes)), bodies: string[] = [];
  for (let at = raw.indexOf("stream\n"); at >= 0; at = raw.indexOf("stream\n", at + 7)) {
    if (raw.subarray(at - 3, at).toString() === "end") continue;
    try { bodies.push(inflateSync(raw.subarray(at + 7, raw.indexOf("endstream", at))).toString("latin1")); } catch { /* not packed text */ }
  }
  const tables = bodies.filter((b) => b.includes("beginbfchar")).map((b) => new Map([...b.matchAll(/<([0-9a-f]{4})>\s*<([0-9a-f]{4,})>/gi)].map(([, k, v]) => [k.toLowerCase(), Buffer.from(v, "hex").swap16().toString("utf16le")])));
  return bodies.flatMap((b) => [...b.matchAll(/<([0-9a-f]+)>\s*Tj/gi)]).flatMap(([, hex]) => tables.map((t) => (hex.toLowerCase().match(/.{4}/g) ?? []).map((c) => t.get(c) ?? "?").join(""))).join("\n");
}
