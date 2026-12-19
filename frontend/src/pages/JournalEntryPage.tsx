import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { paths, reverseJournalEntry } from '../api/endpoints'
import type { JournalEntry } from '../api/types'
import { Amount } from '../components/Amount'
import { ConfirmDialog } from '../components/Dialog'
import { Alert, EmptyState, ErrorAlert, LoadingBlock } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/toast-context'
import { useLanguage } from '../i18n/language-context'
import { formatDate, formatDateTime, todayIso } from '../lib/dates'
import { sumTetri, toTetri } from '../lib/money'
import { useApi } from '../lib/useApi'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function JournalEntryPage() {
  const id = Number(useParams().id)
  const validId = Number.isInteger(id) && id > 0
  useDocumentTitle(validId ? `Entry #${id}` : 'Entry')
  const [today] = useState(todayIso)
  const navigate = useNavigate()
  const toast = useToast()
  const { lang, name, otherName } = useLanguage()

  const loaded = useApi<JournalEntry>(validId ? paths.journalEntry(id) : null)
  // While moving from one entry to another, ignore the previous entry's data.
  const entry = loaded.data?.id === id ? loaded.data : undefined

  // The API has no "reversed by" field. A reversal is always dated on or after the original,
  // so the entries from the original's date onwards are enough to find it.
  const later = useApi<JournalEntry[]>(entry && entry.reversalOfId === null ? paths.journalEntries(entry.entryDate, null) : null)
  const reversal = later.data?.find((candidate) => candidate.reversalOfId === id)

  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function reverse() {
    setBusy(true)
    setActionError(null)
    try {
      const created = await reverseJournalEntry(id)
      toast.show(`Entry #${created.id} posted. It reverses entry #${id}.`)
      setBusy(false)
      setConfirming(false)
      navigate(`/journal/${created.id}`)
    } catch (err) {
      setBusy(false)
      setConfirming(false)
      setActionError(errorMessage(err))
      later.reload()
    }
  }

  if (!validId || (loaded.error instanceof ApiError && loaded.error.status === 404)) {
    return (
      <EmptyState
        icon="search"
        title={validId ? `Entry #${id} doesn’t exist` : 'No such entry'}
        action={
          <Link to="/journal" className="btn">
            Back to the journal
          </Link>
        }
      >
        It may belong to another user, or the number is mistyped.
      </EmptyState>
    )
  }
  if (loaded.error) return <ErrorAlert error={loaded.error} onRetry={loaded.reload} />
  if (!entry) return <LoadingBlock />

  const isReversal = entry.reversalOfId !== null
  const canReverse = !isReversal && !reversal && !later.loading
  const totalDebit = sumTetri(entry.lines.map((line) => toTetri(line.debit)))
  const totalCredit = sumTetri(entry.lines.map((line) => toTetri(line.credit)))

  return (
    <>
      <PageHeader
        back={{ to: '/journal', label: 'Journal' }}
        title={`Entry #${entry.id}`}
        subtitle={
          <>
            {formatDate(entry.entryDate)} · posted {formatDateTime(entry.createdAt)}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => window.print()}>
              <Icon name="printer" /> Print
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => navigate('/journal/new', { state: { copyFrom: entry } })}
              title="Start a new entry with the same accounts and amounts"
            >
              <Icon name="copy" /> Copy as new
            </button>
            {canReverse && (
              <button type="button" className="btn btn-danger-outline" onClick={() => setConfirming(true)}>
                <Icon name="undo" /> Reverse…
              </button>
            )}
          </>
        }
      />

      {actionError && <Alert kind="error" title="The entry was not reversed">{actionError}</Alert>}
      {isReversal && (
        <Alert kind="info" title={`This entry reverses entry #${entry.reversalOfId}`}>
          <p>
            It swaps every debit and credit of <Link to={`/journal/${entry.reversalOfId}`}>entry #{entry.reversalOfId}</Link>,
            so the two cancel out. A reversal can’t be reversed itself; post a new entry instead.
          </p>
        </Alert>
      )}
      {reversal && (
        <Alert kind="warning" title={`Reversed by entry #${reversal.id} on ${formatDate(reversal.entryDate)}`}>
          <p>
            Together with <Link to={`/journal/${reversal.id}`}>entry #{reversal.id}</Link> it adds up to zero on every
            account. To record the correct amounts, use “Copy as new”.
          </p>
        </Alert>
      )}

      <div className="card">
        <p className="entry-description">{entry.description}</p>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="num narrow">Line</th>
                <th>Account</th>
                <th className="num">Debit</th>
                <th className="num">Credit</th>
              </tr>
            </thead>
            <tbody>
              {entry.lines.map((line) => (
                <tr key={line.lineNo}>
                  <td className="num narrow muted">{line.lineNo}</td>
                  <td>
                    <Link
                      to={`/reports/general-ledger?accountId=${line.accountId}&from=all&to=${entry.entryDate > today ? entry.entryDate : today}`}
                      className="account-link"
                      title="Open the general ledger of this account"
                    >
                      <span className="code">{line.accountCode}</span> {name(line.accountNameEn, line.accountNameKa)}
                    </Link>
                    <span className="alt-name" lang={lang === 'en' ? 'ka' : 'en'}>
                      {otherName(line.accountNameEn, line.accountNameKa)}
                    </span>
                  </td>
                  <td className="num">
                    <Amount value={line.debit} blankZero />
                  </td>
                  <td className="num">
                    <Amount value={line.credit} blankZero />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th />
                <th>Total</th>
                <th className="num">
                  <Amount value={totalDebit} />
                </th>
                <th className="num">
                  <Amount value={totalCredit} />
                </th>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Reverse entry #${entry.id}?`}
        confirmLabel="Reverse entry"
        danger
        busy={busy}
        onConfirm={reverse}
        onCancel={() => setConfirming(false)}
      >
        <p>
          This posts a <strong>new entry dated today ({formatDate(today)})</strong> with every debit and credit swapped.
          Together, the two entries cancel out on every account.
        </p>
        <p className="muted">
          The original stays in the journal. A reversal is permanent: it can’t be deleted or reversed itself.
        </p>
      </ConfirmDialog>
    </>
  )
}
