/** Days as "2027-01-04". Working days are Monday to Friday, without the US federal holidays. */
const DAY = 86400_000, at = (d: string) => Date.parse(`${d}T00:00:00Z`), text = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The federal holidays of a year, on the day they are kept: a Saturday moves to Friday, a Sunday to Monday. */
export function holidays(year: number): string[] {
  const fixed = (month: number, day: number) => { const t = Date.UTC(year, month - 1, day), w = new Date(t).getUTCDay(); return text(w === 6 ? t - DAY : w === 0 ? t + DAY : t); };
  const nth = (month: number, weekday: number, n: number) => { const first = Date.UTC(year, month - 1, 1); return text(first + (((weekday - new Date(first).getUTCDay() + 7) % 7) + (n - 1) * 7) * DAY); };
  const lastMonday = (month: number) => { const end = Date.UTC(year, month, 0); return text(end - ((new Date(end).getUTCDay() + 6) % 7) * DAY); };
  return [fixed(1, 1), nth(1, 1, 3), nth(2, 1, 3), lastMonday(5), fixed(6, 19), fixed(7, 4), nth(9, 1, 1), nth(10, 1, 2), fixed(11, 11), nth(11, 4, 4), fixed(12, 25)];
}
export function isWorkday(day: string): boolean {
  const w = new Date(at(day)).getUTCDay(), y = Number(day.slice(0, 4));
  // New Year's Day on a Saturday is kept on December 31 of the year before.
  return w !== 0 && w !== 6 && ![...holidays(y), ...holidays(y + 1)].includes(day);
}
/** The working day that is `n` working days after `day`, or before it when `n` is negative. */
export function workday(day: string, n: number): string {
  let t = at(day);
  for (let left = Math.abs(n); left > 0;) { t += Math.sign(n) * DAY; if (isWorkday(text(t))) left--; }
  return text(t);
}
