import { afterEach, expect, test, vi } from "vitest";
import { seedSample } from "@/product/seed";
import { isWorkday } from "@/product/workdays";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { dateIn, dayOf, momentIn, setZone, today } from "@/server/zone";
import { pdfText } from "./pdf-text";
import { signUp } from "./helpers";
import { firstPlan } from "./rack";

afterEach(() => { vi.useRealTimers(); });
const all = <T>(sql: string, ws: string) => db().prepare(sql).all(ws) as T[];

test("the sample shop works and delivers on working days, in working hours, wherever and whenever it is opened", async () => {
  // noon in New York, late evening in Los Angeles, a Saturday, a holiday, and the day the clocks change
  for (const [zone, now] of [["America/New_York", "2027-01-05T17:00:00Z"], ["America/Los_Angeles", "2027-01-21T06:00:00Z"], ["Asia/Karachi", "2027-03-01T05:00:00Z"], ["America/Chicago", "2027-01-16T16:00:00Z"], ["America/Denver", "2027-01-18T01:00:00Z"], ["America/New_York", "2027-03-15T14:00:00Z"]] as const) {
    const s = await signUp(), ws = { id: s.ws }; setZone(ws, zone);
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
    await seedSample({ id: s.ws, data: scoped(s.ws) });
    const why = `${zone} ${now}`, day = today(ws), due = all<{ due: string }>("select due from job where workspace_id = ? order by due", s.ws).map((j) => j.due);
    expect(due.every(isWorkday), `${why} due ${due}`).toBe(true); expect(due.filter((d) => d > day), why).toHaveLength(3);
    const log = all<{ at: string; action: string; subject: string }>("select at, action, subject from audit where workspace_id = ? order by id", s.ws), last = log.pop()!;
    expect([last.action, last.subject]).toEqual(["plan.started", "Plan 2"]);
    expect(log[0].action).toBe("workspace.created"); expect(log.map((l) => l.at), why).toEqual(log.map((l) => l.at).sort());
    for (const { at, action } of log) {
      expect(isWorkday(dayOf(ws, at)) && dayOf(ws, at) < day, `${why} ${action} ${at}`).toBe(true);
      const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(new Date(at))); expect(hour >= 8 && hour < 16, `${why} ${action} ${at}`).toBe(true);
    }
    const cut = all<{ cut_at: string }>("select cut_at from layout where workspace_id = ? and cut_at is not null", s.ws); expect(cut).toHaveLength(1);
    expect(dateIn(ws, cut[0].cut_at), why).toMatch(/, 11:50 AM$/); expect(dayOf(ws, cut[0].cut_at) < due[0], why).toBe(true);
    vi.useRealTimers();
  }
}, 120_000);

test("times on screen are the shop's own, and a day stays the same day", async () => {
  const ws = { id: (await signUp()).ws }, at = "2027-01-05T01:07:00.000Z";
  for (const [zone, text] of [["America/New_York", "Jan 4, 8:07 PM"], ["America/Los_Angeles", "Jan 4, 5:07 PM"], ["Asia/Tokyo", "Jan 5, 10:07 AM"]]) { setZone(ws, zone); expect(dateIn(ws, at)).toBe(text); expect(dateIn(ws, "2027-01-04", true)).toBe("Jan 4"); }
  setZone(ws, "America/Los_Angeles"); expect(momentIn(ws, "2027-01-04", "08:20").toISOString()).toBe("2027-01-04T16:20:00.000Z"); expect(momentIn(ws, "2027-07-06", "08:20").toISOString()).toBe("2027-07-06T15:20:00.000Z");
});

test("the order list has its date in words", async () => {
  const p = await signUp(), { plan } = await firstPlan(p); await p.ok("PUT", "/api/workspace/zone", { zone: "America/New_York" });
  db().prepare("update plan set created_at = ? where id = ?").run("2027-01-02T01:00:00.000Z", plan);
  expect(pdfText(await (await p.get(`/api/plans/${plan}/file?what=order`)).arrayBuffer())).toContain("January 1, 2027");
});
