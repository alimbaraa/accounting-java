import { describe, expect, it } from 'vitest'
import type { AccountType } from '../api/types'
import { journalEntry } from '../test/fixtures'
import { monthlyIncomeAndExpenses } from './monthly'

const typeOf = new Map<number, AccountType>([
  [4, 'ASSET'],
  [7, 'REVENUE'],
  [9, 'EXPENSE'],
])

describe('monthlyIncomeAndExpenses', () => {
  it('adds up income and expenses by month for one year', () => {
    const months = monthlyIncomeAndExpenses(
      [
        journalEntry(1, '2026-10-20', 'Cash sale', [[4, '3450.00', 0], [7, 0, '3450.00']]),
        journalEntry(2, '2026-11-05', 'Rent', [[9, '1200.00', 0], [4, 0, '1200.00']]),
        journalEntry(3, '2025-11-05', 'Rent last year', [[9, '999.00', 0], [4, 0, '999.00']]),
      ],
      typeOf,
      2026,
    )
    expect(months).toHaveLength(12)
    expect(months[9]).toEqual({ month: 10, income: 345000n, expenses: 0n })
    expect(months[10]).toEqual({ month: 11, income: 0n, expenses: 120000n })
    expect(months[0]).toEqual({ month: 1, income: 0n, expenses: 0n })
  })

  it('lets a reversal cancel the original', () => {
    const months = monthlyIncomeAndExpenses(
      [
        journalEntry(1, '2026-12-05', 'Rent', [[9, '1200.00', 0], [4, 0, '1200.00']]),
        journalEntry(2, '2026-12-19', 'Reversal', [[9, 0, '1200.00'], [4, '1200.00', 0]], 1),
      ],
      typeOf,
      2026,
    )
    expect(months[11].expenses).toBe(0n)
  })
})
