import { describe, expect, it } from 'vitest'
import type { Account } from '../api/types'
import { testAccounts } from '../test/fixtures'
import { addSubAccountBlockedReason, nextChildCode, searchAccounts } from './accounts'

const accounts = testAccounts()
const byCode = (code: string) => accounts.find((account) => account.code === code)!

describe('nextChildCode', () => {
  it('continues after the highest custom sub-account', () => {
    expect(nextChildCode(byCode('1210'), accounts)).toBe('1210 0002')
  })

  it('ignores the built-in children: the first custom one under 1200 is 0001', () => {
    expect(nextChildCode(byCode('1200'), accounts)).toBe('1200 0001')
  })
})

describe('addSubAccountBlockedReason', () => {
  it('allows an ordinary account', () => {
    expect(addSubAccountBlockedReason(byCode('1210'), accounts, false)).toBeNull()
  })

  it('refuses top-level groups', () => {
    expect(addSubAccountBlockedReason(byCode('1000'), accounts, false)).toMatch(/Top-level groups/)
  })

  it('refuses the mixed folders like 9100', () => {
    const mixed: Account = { ...byCode('7420'), id: 50, code: '9100' }
    expect(addSubAccountBlockedReason(mixed, accounts, false)).toMatch(/mixes income and expenses/)
  })

  it('refuses an account that already has entries', () => {
    expect(addSubAccountBlockedReason(byCode('1210 0001'), accounts, true)).toMatch(/already has journal entries/)
  })

  it('refuses codes longer than the database column', () => {
    const deep: Account = { ...byCode('1210 0001'), id: 51, code: '1210 0001 0001 0001', parentId: 4 }
    expect(addSubAccountBlockedReason(deep, [...accounts, deep], false)).toMatch(/nested this deep/)
  })
})

describe('searchAccounts', () => {
  it('puts codes that start with the query first', () => {
    expect(searchAccounts(accounts, '12').map((account) => account.code)).toEqual(['1200', '1210', '1210 0001'])
  })

  it('finds Georgian and English names, ignoring case and spaces', () => {
    expect(searchAccounts(accounts, 'ბანკი').map((account) => account.code)).toEqual(['1210 0001'])
    expect(searchAccounts(accounts, 'tbc bank').map((account) => account.code)).toEqual(['1210 0001'])
    expect(searchAccounts(accounts, '12100001').map((account) => account.code)).toEqual(['1210 0001'])
  })

  it('returns everything for an empty query', () => {
    expect(searchAccounts(accounts, '  ')).toHaveLength(accounts.length)
  })
})
