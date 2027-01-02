import { afterEach, expect, test, vi } from "vitest";
import { orderPdf } from "@/product/paper";
import { seedSample } from "@/product/seed";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { setZone } from "@/server/zone";
import { signUp } from "./helpers";
import { firstPlan } from "./rack";

const made = vi.hoisted(() => ({ on: [] as string[] }));
vi.mock("@/product/paper", async (real) => { const all = await real<typeof import("@/product/paper")>(); return { ...all, orderPdf: (x: Parameters<typeof orderPdf>[0]) => { made.on.push(x.on); return all.orderPdf(x); } }; });
afterEach(() => { vi.useRealTimers(); });

test("the order list has the day the plan was made, where the shop is", async () => {
  const p = await signUp(), { plan } = await firstPlan(p); made.on = [];
  // In America the day in UTC is one ahead, in Tokyo one behind.
  for (const [zone, at] of [["America/New_York", "2027-01-15T01:00:00.000Z"], ["America/Los_Angeles", "2027-01-15T01:00:00.000Z"], ["Asia/Tokyo", "2027-01-14T20:00:00.000Z"]]) {
    await p.ok("PUT", "/api/workspace/zone", { zone }); db().prepare("update plan set created_at = ? where id = ?").run(at, plan);
    const res = await p.get(`/api/plans/${plan}/file?what=order`); expect([res.status, res.headers.get("content-type")]).toEqual([200, "application/pdf"]);
  }
  expect(made.on).toEqual(["2027-01-14", "2027-01-14", "2027-01-15"]);
});
test("the sample's jobs are due by the visitor's day, and the export is named by it", async () => {
  const first = async (zone: string) => { const s = await signUp(); setZone({ id: s.ws }, zone); await seedSample({ id: s.ws, data: scoped(s.ws) }); return { s, due: (db().prepare("select due from job where workspace_id = ? order by due").all(s.ws) as { due: string }[]).map((j) => j.due) }; };
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-15T01:00:00Z") });
  const la = await first("America/Los_Angeles"), tokyo = await first("Asia/Tokyo");
  // two working days back from Thursday in Los Angeles, and from Friday in Tokyo
  expect(la.due[0]).toBe("2027-01-12"); expect(tokyo.due[0]).toBe("2027-01-13");
  expect((await la.s.get("/api/workspace/export")).headers.get("content-disposition")).toContain("export-2027-01-14.zip");
});
