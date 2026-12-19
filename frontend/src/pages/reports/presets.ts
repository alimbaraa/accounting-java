import { endOfPreviousMonth, startOfMonth, startOfYear, yearOf } from '../../lib/dates'
import type { Preset } from './controls'

/** Quick choices for one date ("as of"). null means "today", the default. */
export function asOfPresets(today: string): Preset[] {
  const lastYear = yearOf(today) - 1
  return [
    { label: 'Today', values: { asOf: null } },
    { label: 'End of last month', values: { asOf: endOfPreviousMonth(today) } },
    { label: `End of ${lastYear}`, values: { asOf: `${lastYear}-12-31` } },
  ]
}

/** Quick choices for a period. from: null = this year (the default), "all" = since the first entry. */
export function periodPresets(today: string): Preset[] {
  const year = yearOf(today)
  return [
    { label: 'This month', values: { from: startOfMonth(today), to: null } },
    { label: 'This year', values: { from: null, to: null } },
    { label: String(year - 1), values: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` } },
    { label: 'All time', values: { from: 'all', to: null } },
  ]
}

/** The "from" of a period report. Missing = January 1st of this year; "all" = no limit. */
export function periodFrom(param: string | null, today: string): string | null {
  if (param === 'all') return null
  return param || startOfYear(today)
}

/** The "levels" setting from the URL: 1-9, or null for every level. */
export function parseLevel(value: string | null): number | null {
  const level = Number(value)
  return value !== null && Number.isInteger(level) && level >= 1 && level <= 9 ? level : null
}
