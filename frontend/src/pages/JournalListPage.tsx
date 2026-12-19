import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { paths } from '../api/endpoints'
import type { JournalEntry } from '../api/types'
import { Amount } from '../components/Amount'
import { EmptyState, ErrorAlert, LoadingBlock } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { downloadCsv, type CsvCell } from '../lib/csv'
import { formatDate } from '../lib/dates'
import { toTetri } from '../lib/money'
import { useApi } from '../lib/useApi'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { LinesSummary } from './journal/LinesSummary'

export default function JournalListPage() {
  useDocumentTitle('Journal')
  const navigate = useNavigate()
  // Filters live in the URL (?from=...&to=...&q=...), so a filtered list can be bookmarked.
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const query = params.get('q') ?? ''
  const badRange = from !== '' && to !== '' && from > to

  const { data, error, loading, reload } = useApi<JournalEntry[]>(
    badRange ? null : paths.journalEntries(from || null, to || null),
  )

  function setParam(key: string, value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  // Which entries have been reversed, and by which entry.
  const reversedBy = useMemo(() => {
    const map = new Map<number, number>()
    for (const entry of data ?? []) if (entry.reversalOfId !== null) map.set(entry.reversalOfId, entry.id)
    return map
  }, [data])

  const entries = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    if (!q) return data ?? []
    return (data ?? []).filter(
      (entry) =>
        entry.description.toLocaleLowerCase().includes(q) ||
        `#${entry.id}` === q ||
        String(entry.id) === q ||
        entry.lines.some(
          (line) =>
            line.accountCode.toLocaleLowerCase().includes(q) ||
            line.accountNameEn.toLocaleLowerCase().includes(q) ||
            line.accountNameKa.toLocaleLowerCase().includes(q),
        ),
    )
  }, [data, query])

  function exportCsv() {
    const rows: CsvCell[][] = [['Date', 'Entry', 'Description', 'Reversal of', 'Line', 'Account code', 'Account (English)', 'Account (Georgian)', 'Debit', 'Credit']]
    for (const entry of [...entries].reverse()) {
      for (const line of entry.lines) {
        rows.push([entry.entryDate, entry.id, entry.description, entry.reversalOfId, line.lineNo, line.accountCode, line.accountNameEn, line.accountNameKa, toTetri(line.debit), toTetri(line.credit)])
      }
    }
    downloadCsv(`journal${from ? `-from-${from}` : ''}${to ? `-to-${to}` : ''}.csv`, rows)
  }

  const hasFilters = from !== '' || to !== '' || query !== ''

  return (
    <>
      <PageHeader
        title="Journal"
        subtitle="Every posted entry, newest first. Entries are never edited; mistakes are reversed."
        actions={
          <>
            <button type="button" className="btn" onClick={exportCsv} disabled={!data || entries.length === 0}>
              <Icon name="download" /> CSV
            </button>
            <Link to="/journal/new" className="btn btn-primary">
              <Icon name="plus" /> New entry
            </Link>
          </>
        }
      />

      <div className="card">
        <div className="toolbar">
          <label className="search">
            <Icon name="search" />
            <span className="sr-only">Search entries</span>
            <input
              type="search"
              className="input"
              placeholder="Search description, entry number or account"
              value={query}
              onChange={(event) => setParam('q', event.target.value)}
            />
          </label>
          <label className="inline-field">
            From
            <input type="date" className="input" value={from} onChange={(e) => setParam('from', e.target.value)} />
          </label>
          <label className="inline-field">
            To
            <input type="date" className="input" value={to} onChange={(e) => setParam('to', e.target.value)} />
          </label>
          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setParams({}, { replace: true })}>
              Clear filters
            </button>
          )}
        </div>

        {badRange && <p className="field-error toolbar-error">“From” must not be after “To”.</p>}
        {error && <ErrorAlert error={error} onRetry={reload} />}
        {!data && loading && <LoadingBlock />}

        {data && data.length === 0 && !hasFilters && (
          <EmptyState
            icon="book"
            title="No journal entries yet"
            action={
              <Link to="/journal/new" className="btn btn-primary">
                <Icon name="plus" /> Post your first entry
              </Link>
            }
          >
            An entry records one business event, like a sale or a payment, with equal debits and credits.
          </EmptyState>
        )}
        {data && entries.length === 0 && hasFilters && (
          <EmptyState icon="search" title="No entries match these filters" />
        )}

        {data && entries.length > 0 && (
          <div className={loading ? 'table-wrap is-refreshing' : 'table-wrap'}>
            <table className="table journal-table">
              <thead>
                <tr>
                  <th className="date-col">Date</th>
                  <th className="num narrow hide-sm">No.</th>
                  <th>Description</th>
                  <th className="hide-sm">Accounts</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const reversal = reversedBy.get(entry.id)
                  return (
                    <tr
                      key={entry.id}
                      className={reversal ? 'clickable is-reversed' : 'clickable'}
                      onClick={() => navigate(`/journal/${entry.id}`)}
                    >
                      <td className="date-col">
                        {formatDate(entry.entryDate)}
                        {/* on phones the number moves under the date to save a column */}
                        <Link
                          to={`/journal/${entry.id}`}
                          className="show-sm entry-no"
                          onClick={(e) => e.stopPropagation()}
                        >
                          #{entry.id}
                        </Link>
                      </td>
                      <td className="num narrow hide-sm">
                        <Link to={`/journal/${entry.id}`} onClick={(e) => e.stopPropagation()}>
                          #{entry.id}
                        </Link>
                      </td>
                      <td>
                        <span className="entry-description-cell">{entry.description}</span>
                        {entry.reversalOfId !== null && (
                          <span className="badge badge-neutral">Reversal of #{entry.reversalOfId}</span>
                        )}
                        {reversal && <span className="badge badge-warning">Reversed by #{reversal}</span>}
                      </td>
                      <td className="hide-sm">
                        <LinesSummary entry={entry} />
                      </td>
                      <td className="num">
                        <Amount value={entry.total} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="table-footnote">
              {entries.length === data.length
                ? `${data.length} ${data.length === 1 ? 'entry' : 'entries'}`
                : `${entries.length} of ${data.length} entries`}
            </p>
          </div>
        )}
      </div>
    </>
  )
}
