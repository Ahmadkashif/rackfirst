import { api } from "@/server/api";
import { type Job, JobChange } from "@/product/store";

export const PATCH = api(async ({ ws, params, body }) => {
  const change = await body(JobChange), old = ws.data.get<Job>("job", params.id, "That job");
  const job = ws.data.update<Job>("job", old.id, change), short = (j: Job) => ({ name: j.name, customer: j.customer, due: j.due, hold: !!j.hold });
  ws.record("job.changed", job.name, short(old), short(job));
  return { job };
});
export const DELETE = api(({ ws, params }) => { ws.record("job.deleted", ws.data.remove<Job>("job", params.id, "That job").name); });
