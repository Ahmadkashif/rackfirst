import { png, type Person, upload } from "./helpers";
import { firstPlan, material, square } from "./rack";

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.png", png))).file.id}` },
  "/api/jobs/[id]": { make: async (p) => `/api/jobs/${(await p.ok("POST", "/api/jobs", { name: "SECRET-A" })).job.id}`, change: { name: "stolen" } },
  "/api/materials/[id]": { make: async (p) => `/api/materials/${await material(p, "SECRET-A steel")}`, change: { name: "stolen", sheets: [] } },
  "/api/pieces/[id]": { make: async (p) => `/api/pieces/${(await p.ok("POST", "/api/pieces", { material_id: await material(p, "SECRET-A plate"), shape: square(400), note: "SECRET-A" })).pieces[0].id}`, change: { status: "scrapped" } },
  "/api/parts/[id]": { make: async (p) => {
    const { job } = await p.ok("POST", "/api/jobs", { name: "SECRET-A" });
    return `/api/parts/${(await p.ok("POST", "/api/parts", { job_id: job.id, parts: [{ material_id: await material(p, "SECRET-A bar"), name: "SECRET-A", shape: square(50), qty: 1 }] })).parts[0].id}`;
  }, change: { qty: 99 } },
  "/api/plans/[id]": { make: async (p) => `/api/plans/${(await firstPlan(p)).plan}`, change: { stop: "cancel" } },
  "/api/plans/[id]/file": { make: async (p) => `/api/plans/${(await firstPlan(p)).plan}/file?what=csv` },
  "/api/layouts/[id]": { make: async (p) => `/api/layouts/${(await firstPlan(p)).layouts[0].id}`, change: { do: "cut", keep: [] } },
  "/api/layouts/[id]/file": { make: async (p) => `/api/layouts/${(await firstPlan(p)).layouts[0].id}/file?what=dxf` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/contact", "/api/billing/webhook"];
