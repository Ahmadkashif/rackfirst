import { expect, test } from "vitest";
import { holidays, isWorkday, workday } from "@/product/workdays";

test("the federal holidays of 2027, on the days they are kept", () => {
  expect(holidays(2027)).toEqual(["2027-01-01", "2027-01-18", "2027-02-15", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-10-11", "2027-11-11", "2027-11-25", "2027-12-24"]);
  expect(holidays(2026)).toEqual(["2026-01-01", "2026-01-19", "2026-02-16", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-10-12", "2026-11-11", "2026-11-26", "2026-12-25"]);
});
test("working days skip weekends and holidays, both ways and over the new year", () => {
  expect(workday("2027-01-05", -1)).toBe("2027-01-04"); expect(workday("2027-01-05", -2)).toBe("2026-12-31");
  expect(workday("2027-01-15", 1)).toBe("2027-01-19"); expect(workday("2026-12-24", 1)).toBe("2026-12-28");
  expect(workday("2027-01-16", 1)).toBe("2027-01-19"); expect(workday("2027-01-16", -1)).toBe("2027-01-15");
  // New Year's Day 2028 is a Saturday, so the Friday before it is free
  expect(isWorkday("2027-12-31")).toBe(false); expect(workday("2027-12-30", 1)).toBe("2028-01-03");
  expect(workday("2027-01-16", 0)).toBe("2027-01-16");
});
