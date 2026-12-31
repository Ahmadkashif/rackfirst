import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
import { DxfError, readDxf } from "@/engine/dxf";
import { areaOf, sizeOf, sound } from "@/engine/shapes";

/** Reads a DXF file and shows the parts in it. Nothing is stored: the parts come back when the person saves them. */
export const POST = api(async ({ req }) => {
  const f = await form(req), file = f.get("file");
  if (!(file instanceof File)) throw new Oops(400, "Choose a DXF file.");
  if (/\.(dwg|pdf|step|stp|svg)$/i.test(file.name)) throw new Oops(415, `${file.name} is not a DXF file. Save it as DXF in your drawing program and try again.`);
  const scale = Number(f.get("scale")) || undefined, use = f.getAll("layer").map(String);
  if (scale !== undefined && !(scale > 0 && scale <= 1000)) throw new Oops(400, "Choose the units of the drawing.");
  try {
    const bytes = new Uint8Array(await file.arrayBuffer()); let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
    const r = readDxf(text, { scale, ...(use.length ? { useLayers: use } : {}) }), problems: string[] = [];
    const parts = r.parts.slice(0, 200).flatMap((d, i) => { try { const shape = sound(d, `Shape ${i + 1}`), s = sizeOf(shape); return [{ shape, ...s, area: areaOf(shape), holes: shape.holes.length }]; } catch (e) { problems.push((e as Error).message); return []; } });
    if (r.parts.length > 200) problems.push("Only the first 200 shapes were read.");
    return { name: file.name.replace(/\.dxf$/i, ""), parts, units: r.units, unitsKnown: r.unitsKnown, scale: r.scale, layers: r.layers, notes: [...r.notes, ...problems] };
  } catch (e) {
    if (e instanceof DxfError) throw new Oops(400, `${file.name}: ${e.message}`, "bad_dxf");
    throw e;
  }
});
