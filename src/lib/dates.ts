// The corporation works in India time. Days are always counted there, whatever clock the server runs on.
const OFFSET = "+05:30"; // India has no daylight saving

/** Calendar day in India as YYYY-MM-DD. */
export function indiaDay(d: Date = new Date()): string {
  return new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}
export const dayStart = (day: string) => new Date(`${day}T00:00:00${OFFSET}`);
export const dayEnd = (day: string) => new Date(`${day}T23:59:59.999${OFFSET}`);

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** True for a real date from 1900: "2026-02-31" has the right shape but does not exist, and the database has no year 0. */
export function isCalendarDay(v: string): boolean {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN;
  return v >= "1900" && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}
