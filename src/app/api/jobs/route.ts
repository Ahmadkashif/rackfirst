import { api } from "@/server/api";
import { type Job, jobs, NewJob } from "@/product/store";

export const GET = api(({ ws }) => ({ jobs: jobs(ws.id) }));
export const POST = api(async ({ ws, body }) => {
  const job = ws.data.insert<Job>("job", await body(NewJob));
  ws.record("job.added", job.name);
  return { job };
});
