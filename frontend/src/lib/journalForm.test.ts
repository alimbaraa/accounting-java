import { describe, expect, it } from 'vitest'
import { journalEntry } from '../test/fixtures'
import {
  balanceDraft,
  checkDraft,
  draftFromEntry,
  mapServerErrors,
  newLine,
  toRequest,
  type EntryDraft,
} from './journalForm'

const today = '2026-12-19'
const postable = new Set([4, 5, 7, 9]) // leaf accounts; 2 and 3 have sub-accounts

type Line = [accountId: number | null, debit: string, credit: string]

function draft(lines: Line[], extra: Partial<EntryDraft> = {}): EntryDraft {
  return {
    entryDate: today,
    description: 'Cash sale',
    lines: lines.map(([accountId, debit, credit]) => newLine(accountId, debit, credit)),
    ...extra,
  }
}

describe('checkDraft', () => {
  it('accepts a balanced entry and totals it exactly', () => {
    const check = checkDraft(draft([[4, '0.10', ''], [5, '0.20', ''], [7, '', '0.30']]), postable, today)
    expect(check.totalDebit).toBe(30n)
    expect(check.totalCredit).toBe(30n)
    expect(check.balanced).toBe(true)
    expect(check.valid).toBe(true)
  })

  it('says how far apart debits and credits are', () => {
    const check = checkDraft(draft([[4, '100', ''], [7, '', '90']]), postable, today)
    expect(check.difference).toBe(1000n)
    expect(check.errors.lines).toBe('Debits and credits must be equal. They differ by 10.00.')
    expect(check.valid).toBe(false)
  })

  it('skips completely blank lines, but needs two real ones', () => {
    const check = checkDraft(draft([[4, '5', ''], [null, '', '']]), postable, today)
    expect(check.lines[1].blank).toBe(true)
    expect(check.errors.lines).toBe('An entry needs at least two lines.')
  })

  it.each<[Line, string]>([
    [[null, '5', ''], 'Choose an account.'],
    [[3, '5', ''], 'This account has sub-accounts. Choose one of them.'],
    [[4, '5', '5'], 'Enter a debit or a credit, not both.'],
    [[4, '', ''], 'Enter a debit or a credit amount.'],
    [[4, '1.234', ''], 'Enter amounts like 150.50 (at most 2 decimals).'],
  ])('explains what is wrong with the line %j', (line, message) => {
    const check = checkDraft(draft([line, [7, '', '5']]), postable, today)
    expect(check.lines[0].error).toBe(message)
    expect(check.valid).toBe(false)
  })

  it('refuses a future date and an empty description', () => {
    const check = checkDraft(
      draft([[4, '5', ''], [7, '', '5']], { entryDate: '2026-12-20', description: '   ' }),
      postable,
      today,
    )
    expect(check.errors.entryDate).toBe('The date can’t be in the future.')
    expect(check.errors.description).toMatch(/^Say what happened/)
  })
})

describe('toRequest', () => {
  it('sends only the filled side, as exact strings, and leaves out blank lines', () => {
    const entry = draft([[4, '1 234,5', ''], [null, '', ''], [7, '', '1234.50']], { description: '  Sale  ' })
    const { request, lineKeys } = toRequest(entry)
    expect(request).toEqual({
      entryDate: today,
      description: 'Sale',
      lines: [
        { accountId: 4, debit: '1234.50' },
        { accountId: 7, credit: '1234.50' },
      ],
    })
    expect(lineKeys).toEqual([entry.lines[0].key, entry.lines[2].key])
  })
})

describe('balanceDraft', () => {
  it('puts the missing amount on the empty line, on the side that balances', () => {
    const balanced = balanceDraft(draft([[4, '250', ''], [7, '', '']]))
    expect(balanced.lines[1]).toMatchObject({ accountId: 7, debit: '', credit: '250.00' })
  })

  it('adds a line when every line already has an amount', () => {
    const balanced = balanceDraft(draft([[4, '', '100'], [7, '', '50']]))
    expect(balanced.lines).toHaveLength(3)
    expect(balanced.lines[2]).toMatchObject({ accountId: null, debit: '150.00', credit: '' })
  })
})

describe('draftFromEntry', () => {
  it('copies accounts and amounts, dated today', () => {
    const copy = draftFromEntry(journalEntry(14, '2026-12-05', 'Office rent', [[9, '1200.00', 0], [4, 0, '1200.00']]), today)
    expect(copy.entryDate).toBe(today)
    expect(copy.description).toBe('Office rent')
    expect(copy.lines.map((line) => [line.accountId, line.debit, line.credit])).toEqual([
      [9, '1200.00', ''],
      [4, '', '1200.00'],
    ])
  })
})

describe('mapServerErrors', () => {
  it('points Spring field names like lines[1].credit at the right draft line', () => {
    const errors = mapServerErrors(
      { 'lines[1].credit': 'numeric value out of bounds', description: 'must not be blank', other: 'ignored' },
      [11, 22],
    )
    expect(errors.lines.get(22)).toBe('credit: numeric value out of bounds')
    expect(errors.fields).toEqual({ description: 'must not be blank' })
  })
})
