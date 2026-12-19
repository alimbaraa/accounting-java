// Account rules the UI needs. They mirror AccountService on the backend,
// so the page can explain a refusal BEFORE the request is sent (the backend still decides).
import type { Account, AccountType } from '../api/types'

export const TYPE_LABELS: Record<AccountType, string> = {
  ASSET: 'Asset',
  LIABILITY: 'Liability',
  EQUITY: 'Equity',
  REVENUE: 'Revenue',
  EXPENSE: 'Expense',
}

/** Mixed folders whose stored type is only a placeholder (same list as AccountService). */
const BLOCKED_PARENT_CODES = new Set(['8000', '9000', '9100'])
const MAX_CODE_LENGTH = 20 // accounts.code is VARCHAR(20)

/** The code the backend will give the next custom sub-account: "1110" -> "1110 0003". */
export function nextChildCode(parent: Account, accounts: readonly Account[]): string {
  let highest = 0
  for (const account of accounts) {
    if (account.parentId === parent.id && !account.system) {
      highest = Math.max(highest, Number(account.code.slice(-4)) || 0)
    }
  }
  return `${parent.code} ${String(highest + 1).padStart(4, '0')}`
}

/** Why a sub-account can't be added under this account, or null if it can. */
export function addSubAccountBlockedReason(
  account: Account,
  accounts: readonly Account[],
  hasEntries: boolean,
): string | null {
  if (account.parentId === null) {
    return 'Top-level groups take no sub-accounts directly. Choose a more specific account.'
  }
  if (BLOCKED_PARENT_CODES.has(account.code)) {
    return `${account.code} mixes income and expenses. Choose a more specific account.`
  }
  if (hasEntries) {
    return 'This account already has journal entries, so it can’t get sub-accounts.'
  }
  if (nextChildCode(account, accounts).length > MAX_CODE_LENGTH) {
    return 'Accounts can’t be nested this deep.'
  }
  return null
}

const normalize = (text: string) => text.toLocaleLowerCase().replace(/\s+/g, '')

/** Search by code ("1110", "11100001") or by English or Georgian name. */
export function accountMatches(account: Account, query: string): boolean {
  const q = normalize(query)
  if (!q) return true
  return (
    normalize(account.code).includes(q) ||
    normalize(account.nameEn).includes(q) ||
    normalize(account.nameKa).includes(q)
  )
}

/** Filtered accounts, codes that START with the query first (typing "611" shows 6110 on top). */
export function searchAccounts(accounts: readonly Account[], query: string): Account[] {
  const q = normalize(query)
  if (!q) return [...accounts]
  const codeFirst: Account[] = []
  const rest: Account[] = []
  for (const account of accounts) {
    if (normalize(account.code).startsWith(q)) codeFirst.push(account)
    else if (accountMatches(account, query)) rest.push(account)
  }
  return [...codeFirst, ...rest]
}
