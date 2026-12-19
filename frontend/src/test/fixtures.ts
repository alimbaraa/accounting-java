// Test data shared by the test files. Plain TypeScript, no React.
import type { Account, JournalEntry } from '../api/types'
import { sumTetri, tetriToDecimalString, toTetri, type MoneyValue } from '../lib/money'

/** A JWT-shaped token. The browser never checks the signature, so "test" will do. */
export function fakeToken({ sub = '7', email = 'demo@test.com', expiresInSeconds = 3600 } = {}): string {
  const encode = (value: object) => {
    const bytes = new TextEncoder().encode(JSON.stringify(value)) // UTF-8, like the backend
    return btoa(String.fromCharCode(...bytes))
      .replace(/=+$/, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
  }
  const now = Math.floor(Date.now() / 1000)
  return `${encode({ alg: 'HS256' })}.${encode({ sub, email, iss: 'accounting-app', iat: now, exp: now + expiresInSeconds })}.test`
}

function account(
  id: number,
  code: string,
  nameEn: string,
  nameKa: string,
  type: Account['type'],
  parentId: number | null,
  system = true,
): Account {
  return { id, code, nameEn, nameKa, type, parentId, system }
}

/** A few accounts of the Georgian chart, enough for most tests. */
export function testAccounts(): Account[] {
  return [
    account(1, '1000', 'Current Assets', 'მიმდინარე აქტივები', 'ASSET', null),
    account(2, '1200', 'Bank Accounts', 'ფული საბანკო ანგარიშებზე', 'ASSET', 1),
    account(3, '1210', 'Local Currency in Resident Banks', 'ეროვნული ვალუტა რეზიდენტ ბანკებში', 'ASSET', 2),
    account(4, '1210 0001', 'TBC Bank GEL', 'თიბისი ბანკი ლარი', 'ASSET', 3, false),
    account(5, '1410', 'Trade Receivables', 'მოთხოვნები მიწოდებიდან', 'ASSET', 1),
    account(6, '6000', 'Operating Revenue', 'საოპერაციო შემოსავლები', 'REVENUE', null),
    account(7, '6110', 'Sales Revenue', 'შემოსავალი რეალიზაციიდან', 'REVENUE', 6),
    account(8, '7000', 'Operating Expenses', 'საოპერაციო ხარჯები', 'EXPENSE', null),
    account(9, '7420', 'Rent Expense', 'საიჯარო ქირა', 'EXPENSE', 8),
  ]
}

/** A journal entry as the API returns it. Lines are [accountId, debit, credit]. */
export function journalEntry(
  id: number,
  entryDate: string,
  description: string,
  lines: [number, MoneyValue, MoneyValue][],
  reversalOfId: number | null = null,
): JournalEntry {
  const accounts = new Map(testAccounts().map((a) => [a.id, a]))
  const total = sumTetri(lines.map(([, debit]) => toTetri(debit)))
  return {
    id,
    entryDate,
    description,
    reversalOfId,
    createdAt: `${entryDate}T08:00:00Z`,
    total: tetriToDecimalString(total),
    lines: lines.map(([accountId, debit, credit], index) => {
      const a = accounts.get(accountId)
      return {
        lineNo: index + 1,
        accountId,
        accountCode: a?.code ?? String(accountId),
        accountNameEn: a?.nameEn ?? '',
        accountNameKa: a?.nameKa ?? '',
        debit,
        credit,
      }
    }),
  }
}
