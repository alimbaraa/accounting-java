// Every backend endpoint the frontend uses, in one list.
// GET endpoints are paths (for useApi); POST endpoints are functions.
import { api } from './client'
import type {
  Account,
  CreateAccountRequest,
  CreateJournalEntryRequest,
  JournalEntry,
  LoginResponse,
  UserResponse,
} from './types'

type QueryValue = string | number | boolean | null | undefined

/** withQuery('/x', { from: '2026-01-01', to: null }) -> '/x?from=2026-01-01' */
export function withQuery(path: string, params: Record<string, QueryValue>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') query.set(key, String(value))
  }
  const text = query.toString()
  return text ? `${path}?${text}` : path
}

export const paths = {
  accounts: () => '/accounts',
  journalEntries: (from?: string | null, to?: string | null) => withQuery('/journal-entries', { from, to }),
  journalEntry: (id: number) => `/journal-entries/${id}`,
  trialBalance: (asOf: string, includeZero: boolean) =>
    withQuery('/reports/trial-balance', { asOf, includeZero }),
  generalLedger: (accountId: number, from: string | null, to: string) =>
    withQuery('/reports/general-ledger', { accountId, from, to }),
  incomeStatement: (from: string | null, to: string, includeZero: boolean) =>
    withQuery('/reports/income-statement', { from, to, includeZero }),
  balanceSheet: (asOf: string, includeZero: boolean) =>
    withQuery('/reports/balance-sheet', { asOf, includeZero }),
}

export function login(email: string, password: string) {
  return api<LoginResponse>('/auth/login', { method: 'POST', body: { email, password } })
}

export function register(email: string, password: string) {
  return api<UserResponse>('/auth/register', { method: 'POST', body: { email, password } })
}

export function createAccount(request: CreateAccountRequest) {
  return api<Account>('/accounts', { method: 'POST', body: request })
}

export function createJournalEntry(request: CreateJournalEntryRequest) {
  return api<JournalEntry>('/journal-entries', { method: 'POST', body: request })
}

export function reverseJournalEntry(id: number) {
  return api<JournalEntry>(`/journal-entries/${id}/reverse`, { method: 'POST' })
}
