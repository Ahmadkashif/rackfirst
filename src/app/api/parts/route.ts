import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { goodShape, type Job, PartIn, type PartRow } from "@/product/store";

const Given = z.object({ job_id: z.string().max(64), parts: z.array(PartIn).min(1, "Choose at least one part").max(500) });
export const POST = api(async ({ ws, body }) => {
  const { job_id, parts } = await body(Given), job = ws.data.get<Job>("job", job_id, "That job");
  return db().transaction(() => {
    const made = parts.map(p => { ws.data.get("material", p.material_id, "That material"); return ws.data.insert<PartRow>("part", { ...p, job_id: job.id, shape: goodShape(p.shape, p.name) }); });
    ws.record("part.added", job.name, undefined, made.map(p => `${p.qty} x ${p.name}`).join(", "));
    return { parts: made.map(p => ({ id: p.id, name: p.name })) };
  })();
});
