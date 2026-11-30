// All booking times are shown in Mauritius time (UTC+4, no daylight saving),
// whatever the timezone of the server or the visitor's browser.
export const TZ = "Indian/Mauritius";
const OFFSET = "+04:00";

const dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

export const isDateStr = (s: unknown): s is string => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  // Round-trip so that impossible dates like 2026-02-30 are rejected.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
export const isTimeStr = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** "YYYY-MM-DD" of today in Mauritius. */
export const todayLocal = () => dateFmt.format(new Date());
/** "YYYY-MM-DD" in Mauritius for an ISO instant. */
export const localDate = (iso: string) => dateFmt.format(new Date(iso));
/** "HH:MM" in Mauritius for an ISO instant. */
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));

/** Mauritius wall-clock date + time -> UTC Date. */
export const toUtc = (date: string, time: string) => new Date(`${date}T${time}:00${OFFSET}`);

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `date`. */
export function weekStart(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((dow + 6) % 7));
}

export function fmtDay(date: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(new Date(`${date}T12:00:00Z`));
}
