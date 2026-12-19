// TypeScript twins of the backend's response and request records.
// Money fields are MoneyValue: a string like "150.50" (see lib/json.ts) or a whole number.
import type { MoneyValue } from '../lib/money'

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'

// ---- auth ----
export type LoginResponse = { accessToken: string; tokenType: string }
export type UserResponse = { id: number; email: string; createdAt: string }

// ---- accounts ----
export type Account = {
  id: number
  code: string
  nameEn: string
  nameKa: string
  type: AccountType
  parentId: number | null
  system: boolean
}

export type CreateAccountRequest = { parentId: number; nameEn: string; nameKa: string }

// ---- journal ----
export type JournalLine = {
  lineNo: number
  accountId: number
  accountCode: string
  accountNameEn: string
  accountNameKa: string
  debit: MoneyValue
  credit: MoneyValue
}

export type JournalEntry = {
  id: number
  entryDate: string
  description: string
  reversalOfId: number | null
  createdAt: string
  total: MoneyValue
  lines: JournalLine[]
}

/** Amounts are sent as strings ("150.50"), so they never pass through a float. */
export type JournalLineRequest = { accountId: number; debit?: string; credit?: string }

export type CreateJournalEntryRequest = {
  entryDate: string
  description: string
  lines: JournalLineRequest[]
}

// ---- reports ----
type AccountInfo = {
  accountId: number
  code: string
  nameEn: string
  nameKa: string
  type: AccountType
}

export type TrialBalanceRow = AccountInfo & {
  parentId: number | null
  leaf: boolean
  debit: MoneyValue
  credit: MoneyValue
  balance: MoneyValue
}

export type TrialBalance = {
  asOf: string
  rows: TrialBalanceRow[]
  totalDebit: MoneyValue
  totalCredit: MoneyValue
  balanced: boolean
}

export type GeneralLedgerLine = {
  entryId: number
  entryDate: string
  description: string
  lineNo: number
  accountId: number
  accountCode: string
  debit: MoneyValue
  credit: MoneyValue
  runningBalance: MoneyValue
}

export type GeneralLedger = {
  accountId: number
  code: string
  nameEn: string
  nameKa: string
  type: AccountType
  from: string | null
  to: string
  openingBalance: MoneyValue
  lines: GeneralLedgerLine[]
  totalDebit: MoneyValue
  totalCredit: MoneyValue
  closingBalance: MoneyValue
}

export type ReportLine = AccountInfo & { parentId: number | null; leaf: boolean; amount: MoneyValue }

export type ReportSection = AccountInfo & { total: MoneyValue; lines: ReportLine[] }

export type IncomeStatement = {
  from: string | null
  to: string
  sections: ReportSection[]
  totalIncome: MoneyValue
  totalExpenses: MoneyValue
  netProfit: MoneyValue
}

export type BalanceSheet = {
  asOf: string
  assets: ReportSection[]
  liabilities: ReportSection[]
  equity: ReportSection[]
  totalAssets: MoneyValue
  totalLiabilities: MoneyValue
  profitNotYetClosed: MoneyValue
  totalEquity: MoneyValue
  totalLiabilitiesAndEquity: MoneyValue
  balanced: boolean
}
