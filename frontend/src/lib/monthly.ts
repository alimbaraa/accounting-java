// Income and expenses per month, for the dashboard chart.
// Same rule as the backend's income statement: each line counts by its own account's type
// (REVENUE: credit - debit, EXPENSE: debit - credit), so mixed folders like 8000 add up correctly.
import type { AccountType, JournalEntry } from '../api/types'
import { toTetri } from './money'

export type MonthTotals = { month: number; income: bigint; expenses: bigint }

export function monthlyIncomeAndExpenses(
  entries: readonly JournalEntry[],
  typeOf: ReadonlyMap<number, AccountType>,
  year: number,
): MonthTotals[] {
  const months: MonthTotals[] = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0n, expenses: 0n }))
  for (const entry of entries) {
    if (Number(entry.entryDate.slice(0, 4)) !== year) continue
    const totals = months[Number(entry.entryDate.slice(5, 7)) - 1]
    for (const line of entry.lines) {
      const type = typeOf.get(line.accountId)
      const debit = toTetri(line.debit)
      const credit = toTetri(line.credit)
      if (type === 'REVENUE') totals.income += credit - debit
      else if (type === 'EXPENSE') totals.expenses += debit - credit
    }
  }
  return months
}
