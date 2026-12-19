import type { JournalEntry, JournalLine } from '../../api/types'
import { useLanguage } from '../../i18n/language-context'
import { toTetri } from '../../lib/money'

/** "Dr 1110 Cash · Cr 6110 Sales" for a list row; "+2" when a side has more accounts. */
export function LinesSummary({ entry }: { entry: JournalEntry }) {
  const { name } = useLanguage()
  const debits = entry.lines.filter((line) => toTetri(line.debit) > 0n)
  const credits = entry.lines.filter((line) => toTetri(line.credit) > 0n)
  const describe = (lines: JournalLine[]) =>
    lines.length === 0
      ? '—'
      : `${lines[0].accountCode} ${name(lines[0].accountNameEn, lines[0].accountNameKa)}${
          lines.length > 1 ? ` +${lines.length - 1}` : ''
        }`
  return (
    <div className="lines-summary">
      <span>
        <abbr title="Debit">Dr</abbr> {describe(debits)}
      </span>
      <span>
        <abbr title="Credit">Cr</abbr> {describe(credits)}
      </span>
    </div>
  )
}
