// The logic of the "new journal entry" form, kept out of the component so it can be unit tested.
// It mirrors JournalService's rules, so mistakes show up while typing. The backend still decides.
import type { CreateJournalEntryRequest, JournalEntry } from '../api/types'
import { formatTetri, parseAmountInput, tetriToDecimalString, toTetri } from './money'

export const MAX_DESCRIPTION = 500 // journal_entries.description is VARCHAR(500)
export const MAX_LINES = 100

/** One line as typed: the amounts are kept as text until they are checked. */
export type LineDraft = { key: number; accountId: number | null; debit: string; credit: string }

export type EntryDraft = { entryDate: string; description: string; lines: LineDraft[] }

let nextKey = 1

/** A new line with a unique key (React uses it to keep each row's inputs in place). */
export function newLine(accountId: number | null = null, debit = '', credit = ''): LineDraft {
  return { key: nextKey++, accountId, debit, credit }
}

export function emptyDraft(today: string): EntryDraft {
  return { entryDate: today, description: '', lines: [newLine(), newLine()] }
}

/** "Copy as new": same description, accounts and amounts, dated today. */
export function draftFromEntry(entry: JournalEntry, today: string): EntryDraft {
  return {
    entryDate: today,
    description: entry.description,
    lines: entry.lines.map((line) => {
      const debit = toTetri(line.debit)
      const credit = toTetri(line.credit)
      return newLine(
        line.accountId,
        debit > 0n ? tetriToDecimalString(debit) : '',
        credit > 0n ? tetriToDecimalString(credit) : '',
      )
    }),
  }
}

export function isBlankLine(line: LineDraft): boolean {
  return line.accountId === null && line.debit.trim() === '' && line.credit.trim() === ''
}

export type LineCheck = {
  /** Completely empty lines are skipped when posting. */
  blank: boolean
  /** null means the text isn't a valid amount. */
  debit: bigint | null
  credit: bigint | null
  error: string | null
}

export function checkLine(line: LineDraft, postable: ReadonlySet<number>): LineCheck {
  const blank = isBlankLine(line)
  const debit = parseAmountInput(line.debit)
  const credit = parseAmountInput(line.credit)
  let error: string | null = null
  if (blank) error = null
  else if (debit === null || credit === null) error = 'Enter amounts like 150.50 (at most 2 decimals).'
  else if (line.accountId === null) error = 'Choose an account.'
  else if (!postable.has(line.accountId)) error = 'This account has sub-accounts. Choose one of them.'
  else if (debit > 0n && credit > 0n) error = 'Enter a debit or a credit, not both.'
  else if (debit === 0n && credit === 0n) error = 'Enter a debit or a credit amount.'
  return { blank, debit, credit, error }
}

export type DraftCheck = {
  lines: LineCheck[]
  totalDebit: bigint
  totalCredit: bigint
  /** Debits minus credits. */
  difference: bigint
  /** Equal, and more than zero. */
  balanced: boolean
  errors: { entryDate?: string; description?: string; lines?: string }
  valid: boolean
}

export function checkDraft(draft: EntryDraft, postable: ReadonlySet<number>, today: string): DraftCheck {
  const lines = draft.lines.map((line) => checkLine(line, postable))
  let totalDebit = 0n
  let totalCredit = 0n
  for (const line of lines) {
    if (line.blank) continue
    totalDebit += line.debit ?? 0n
    totalCredit += line.credit ?? 0n
  }
  const usedLines = lines.filter((line) => !line.blank).length
  const difference = totalDebit - totalCredit

  const errors: DraftCheck['errors'] = {}
  // "YYYY-MM-DD" strings compare correctly as text.
  if (!draft.entryDate) errors.entryDate = 'Choose a date.'
  else if (draft.entryDate > today) errors.entryDate = 'The date can’t be in the future.'

  const description = draft.description.trim()
  if (!description) errors.description = 'Say what happened, for example “Cash sale”.'
  else if (description.length > MAX_DESCRIPTION) errors.description = `At most ${MAX_DESCRIPTION} characters.`

  if (usedLines < 2) errors.lines = 'An entry needs at least two lines.'
  else if (usedLines > MAX_LINES) errors.lines = `An entry can have at most ${MAX_LINES} lines.`
  else if (difference !== 0n) {
    errors.lines = `Debits and credits must be equal. They differ by ${formatTetri(difference < 0n ? -difference : difference)}.`
  }

  const balanced = difference === 0n && totalDebit > 0n
  const valid = Object.keys(errors).length === 0 && lines.every((line) => line.error === null) && balanced
  return { lines, totalDebit, totalCredit, difference, balanced, errors, valid }
}

/**
 * The request for POST /api/journal-entries. Blank lines are left out, and only the side
 * that has an amount is sent, as a string. lineKeys[i] is the draft line behind request line i.
 */
export function toRequest(draft: EntryDraft): { request: CreateJournalEntryRequest; lineKeys: number[] } {
  const used = draft.lines.filter((line) => !isBlankLine(line))
  return {
    request: {
      entryDate: draft.entryDate,
      description: draft.description.trim(),
      lines: used.map((line) => {
        const debit = parseAmountInput(line.debit) ?? 0n
        const credit = parseAmountInput(line.credit) ?? 0n
        return {
          accountId: line.accountId as number,
          ...(debit > 0n ? { debit: tetriToDecimalString(debit) } : {}),
          ...(credit > 0n ? { credit: tetriToDecimalString(credit) } : {}),
        }
      }),
    },
    lineKeys: used.map((line) => line.key),
  }
}

/** Puts the missing amount on the last line without amounts (or a new line), on the side that balances. */
export function balanceDraft(draft: EntryDraft): EntryDraft {
  let difference = 0n
  for (const line of draft.lines) {
    difference += (parseAmountInput(line.debit) ?? 0n) - (parseAmountInput(line.credit) ?? 0n)
  }
  if (difference === 0n) return draft

  const lines = [...draft.lines]
  let index = lines.findLastIndex((line) => line.debit.trim() === '' && line.credit.trim() === '')
  if (index === -1) {
    lines.push(newLine())
    index = lines.length - 1
  }
  const amount = tetriToDecimalString(difference > 0n ? difference : -difference)
  lines[index] = difference > 0n ? { ...lines[index], debit: '', credit: amount } : { ...lines[index], debit: amount, credit: '' }
  return { ...draft, lines }
}

export type ServerErrors = {
  fields: { entryDate?: string; description?: string; lines?: string }
  /** Error messages by draft line key. */
  lines: Map<number, string>
}

/** Spring reports "lines[1].credit"; this finds the draft line it means. */
export function mapServerErrors(fieldErrors: Record<string, string>, lineKeys: readonly number[]): ServerErrors {
  const result: ServerErrors = { fields: {}, lines: new Map() }
  for (const [field, message] of Object.entries(fieldErrors)) {
    const match = /^lines\[(\d+)]\.?(\w*)$/.exec(field)
    if (match) {
      const key = lineKeys[Number(match[1])]
      if (key !== undefined) result.lines.set(key, `${match[2] || 'line'}: ${message}`)
    } else if (field === 'entryDate' || field === 'description' || field === 'lines') {
      result.fields[field] = message
    }
  }
  return result
}
