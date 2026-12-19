// Dates travel as "YYYY-MM-DD" strings, exactly like Java's LocalDate.
// They are never turned into Date objects for logic: new Date("2026-12-19") means
// midnight UTC, which is still the 18th in some time zones.

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const pad = (n: number) => String(n).padStart(2, '0')

/** The calendar date of a Date in the browser's own time zone (not UTC). */
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayIso(): string {
  return isoDate(new Date())
}

export function yearOf(iso: string): number {
  return Number(iso.slice(0, 4))
}

export function startOfYear(iso: string): string {
  return `${iso.slice(0, 4)}-01-01`
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`
}

/** Last day of a month; month is 1-12. Day 0 of the next month is the last day of this one. */
export function endOfMonth(year: number, month: number): string {
  return isoDate(new Date(year, month, 0))
}

export function endOfPreviousMonth(iso: string): string {
  return isoDate(new Date(yearOf(iso), Number(iso.slice(5, 7)) - 1, 0))
}

/** "2026-12-19" -> "19 Dec 2026" */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`
}

/** An Instant from the API ("2026-12-19T08:44:44Z") in local time: "19 Dec 2026, 12:44" */
export function formatDateTime(instant: string): string {
  const date = new Date(instant)
  return `${formatDate(isoDate(date))}, ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
