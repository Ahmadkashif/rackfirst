import { db } from "./db.ts";

/** Used while nobody has told us the zone. */
export const DEFAULT_ZONE = "America/New_York";
type In = { id: string };

/** The zone's proper name, or null when there is no such zone. */
export function zoneName(given: unknown): string | null {
  if (typeof given !== "string" || !/^[A-Za-z][\w+/-]{1,63}$/.test(given)) return null;
  try { return new Intl.DateTimeFormat("en-US", { timeZone: given }).resolvedOptions().timeZone; } catch { return null; }
}

/** `known` is false when the default is used. */
export function zoneOf(ws: In): { zone: string; known: boolean } {
  const { zone } = (db().prepare("select zone from workspace where id = ?").get(ws.id) as { zone: string | null } | undefined) ?? { zone: null };
  return { zone: zone ?? DEFAULT_ZONE, known: !!zone };
}
export const setZone = (ws: In, zone: string) => { db().prepare("update workspace set zone = ? where id = ?").run(zone, ws.id); };

/** For a new workspace: the zone that the browser sent, if it is a real one. */
export function firstZone(ws: In, headers: Headers) {
  const zone = zoneName(headers.get("x-time-zone"));
  if (zone) setZone(ws, zone);
}

const made = new Map<string, Intl.DateTimeFormat>();
function daysIn(zone: string) {
  let f = made.get(zone);
  if (!f) made.set(zone, (f = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })));
  return f;
}
/** The day of a moment in this workspace, such as "2027-01-04". */
export function dayOf(ws: In, moment: string | number | Date): string {
  const p = Object.fromEntries(daysIn(zoneOf(ws).zone).formatToParts(new Date(moment)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const shown = new Map<string, Intl.DateTimeFormat>();
/** A moment as people read it in this workspace: "Jan 4, 8:20 AM". A day such as "2027-01-04" has no zone: "Jan 4". */
export function dateIn(ws: In, at: string, day = false): string {
  const only = at.length === 10, zone = only ? "UTC" : zoneOf(ws).zone, time = !day && !only, key = `${zone} ${time}`;
  let f = shown.get(key);
  if (!f) shown.set(key, (f = new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "short", day: "numeric", ...(time ? { hour: "numeric", minute: "2-digit" } : {}) })));
  return f.format(new Date(at)).replace(/\u202f/g, " ");
}
/** The moment when the clock in this workspace shows this day and time: ("2027-01-04", "08:20"). */
export function momentIn(ws: In, day: string, time: string): Date {
  const want = Date.parse(`${day}T${time}:00Z`), f = new Intl.DateTimeFormat("en-US", { timeZone: zoneOf(ws).zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  let t = want;
  for (let i = 0; i < 2; i++) { const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value])); t += want - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`); }
  return new Date(t);
}
/** Today in this workspace. Use it for every "today", every limit on a day and every date we fill in. */
export const today = (ws: In) => dayOf(ws, Date.now());

const US: [zone: string, name: string][] = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"]];
/** Every zone to choose from. The one in use is always there. */
export function zones(now: string) {
  const us = new Set(US.map(([z]) => z));
  return { us: US, other: [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", now])].filter((z) => !us.has(z)).sort() };
}
