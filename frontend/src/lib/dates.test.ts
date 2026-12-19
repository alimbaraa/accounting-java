import { describe, expect, it } from 'vitest'
import { endOfMonth, endOfPreviousMonth, formatDate, isoDate, startOfMonth, startOfYear, yearOf } from './dates'

describe('dates', () => {
  it('formats ISO dates', () => {
    expect(formatDate('2026-12-19')).toBe('19 Dec 2026')
    expect(formatDate('2026-01-01')).toBe('1 Jan 2026')
  })

  it('finds month ends, leap years included', () => {
    expect(endOfMonth(2024, 2)).toBe('2024-02-29')
    expect(endOfMonth(2026, 2)).toBe('2026-02-28')
    expect(endOfMonth(2026, 12)).toBe('2026-12-31')
  })

  it('finds the end of the previous month, also across a new year', () => {
    expect(endOfPreviousMonth('2026-01-15')).toBe('2025-12-31')
    expect(endOfPreviousMonth('2026-03-31')).toBe('2026-02-28')
  })

  it('uses the calendar date of the local time zone', () => {
    expect(isoDate(new Date(2026, 11, 19, 23, 59))).toBe('2026-12-19')
    expect(startOfYear('2026-12-19')).toBe('2026-01-01')
    expect(startOfMonth('2026-12-19')).toBe('2026-12-01')
    expect(yearOf('2026-12-19')).toBe(2026)
  })
})
