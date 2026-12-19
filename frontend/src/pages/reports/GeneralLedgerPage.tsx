import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { paths } from '../../api/endpoints'
import type { Account, GeneralLedger } from '../../api/types'
import { AccountPicker } from '../../components/AccountPicker'
import { Amount } from '../../components/Amount'
import { TypeBadge } from '../../components/Badges'
import { EmptyState, ErrorAlert, LoadingBlock } from '../../components/Feedback'
import { useLanguage } from '../../i18n/language-context'
import { downloadCsv } from '../../lib/csv'
import { formatDate, todayIso } from '../../lib/dates'
import { toTetri } from '../../lib/money'
import { parentIds } from '../../lib/tree'
import { useApi } from '../../lib/useApi'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { DateField, Presets, PrintHeader, ReportActions, ReportToolbar } from './controls'
import { periodFrom, periodPresets } from './presets'
import { useReportParams } from './useReportParams'

const NO_ACCOUNTS: Account[] = []

export default function GeneralLedgerPage() {
  useDocumentTitle('General ledger')
  const [today] = useState(todayIso)
  const { lang, name, otherName } = useLanguage()
  const [params, update] = useReportParams()
  const accountId = Number(params.get('accountId')) || null
  const from = periodFrom(params.get('from'), today)
  const to = params.get('to') || today
  const badRange = from !== null && from > to

  const accounts = useApi<Account[]>(paths.accounts())
  const ledger = useApi<GeneralLedger>(accountId && !badRange ? paths.generalLedger(accountId, from, to) : null)
  const list = accounts.data ?? NO_ACCOUNTS
  const byId = useMemo(() => new Map(list.map((account) => [account.id, account])), [list])
  const isParent = accountId !== null && parentIds(list).has(accountId)
  const data = ledger.data?.accountId === accountId ? ledger.data : undefined
  const period = `${from ? formatDate(from) : 'First entry'} – ${formatDate(to)}`

  function exportCsv() {
    if (!data) return
    downloadCsv(`general-ledger-${data.code.replace(/\s+/g, '')}-${from ?? 'start'}-to-${to}.csv`, [
      [`${data.code} ${data.nameEn} / ${data.nameKa}`],
      ['Date', 'Entry', 'Description', 'Posted to', 'Debit', 'Credit', 'Balance'],
      [from ?? '', '', 'Opening balance', '', '', '', toTetri(data.openingBalance)],
      ...data.lines.map((line) => [line.entryDate, line.entryId, line.description, line.accountCode, toTetri(line.debit), toTetri(line.credit), toTetri(line.runningBalance)]),
      [to, '', 'Totals and closing balance', '', toTetri(data.totalDebit), toTetri(data.totalCredit), toTetri(data.closingBalance)],
    ])
  }

  return (
    <>
      <ReportToolbar>
        <div className="inline-field ledger-account">
          Account
          <AccountPicker
            accounts={list}
            value={accountId}
            onChange={(id) => update({ accountId: id === null ? null : String(id) })}
            placeholder="Choose an account…"
            aria-label="Account"
          />
        </div>
        <DateField label="From" value={from ?? ''} onChange={(value) => update({ from: value || 'all' })} />
        <DateField label="To" value={to} onChange={(value) => update({ to: value === today ? null : value })} />
        <Presets
          presets={periodPresets(today)}
          isActive={(preset) =>
            periodFrom(preset.values.from ?? null, today) === from && (preset.values.to ?? today) === to
          }
          onPick={(preset) => update(preset.values)}
        />
        <ReportActions onCsv={exportCsv} disabled={!data} />
      </ReportToolbar>
      {data && <PrintHeader title={`General ledger: ${data.code} ${data.nameEn}`} period={period} />}

      {badRange && <p className="field-error">“From” must not be after “To”.</p>}
      {accounts.error && <ErrorAlert error={accounts.error} onRetry={accounts.reload} />}
      {ledger.error && <ErrorAlert error={ledger.error} onRetry={ledger.reload} />}

      {accountId === null ? (
        <div className="card">
          <EmptyState icon="book" title="Choose an account">
            The ledger lists every line posted to the account, with a running balance. For a parent account it
            includes all its sub-accounts.
          </EmptyState>
        </div>
      ) : !data ? (
        ledger.loading && <LoadingBlock />
      ) : (
        <div className={ledger.loading ? 'card report-card is-refreshing' : 'card report-card'}>
          <div className="report-heading">
            <div>
              <h2>
                <span className="code">{data.code}</span> {name(data.nameEn, data.nameKa)}
              </h2>
              <p className="muted">
                <span lang={lang === 'en' ? 'ka' : 'en'}>{otherName(data.nameEn, data.nameKa)}</span> · {period}
                {isParent && ' · includes all sub-accounts'}
              </p>
            </div>
            <TypeBadge type={data.type} />
          </div>

          <dl className="figures">
            <div>
              <dt>Opening balance</dt>
              <dd>
                <Amount value={data.openingBalance} />
              </dd>
            </div>
            <div>
              <dt>Debits</dt>
              <dd>
                <Amount value={data.totalDebit} />
              </dd>
            </div>
            <div>
              <dt>Credits</dt>
              <dd>
                <Amount value={data.totalCredit} />
              </dd>
            </div>
            <div>
              <dt>Closing balance</dt>
              <dd>
                <Amount value={data.closingBalance} />
              </dd>
            </div>
          </dl>

          <div className="table-wrap">
            <table className="table report-table">
              <thead>
                <tr>
                  <th className="date-col">Date</th>
                  <th className="num narrow">Entry</th>
                  <th>Description</th>
                  {isParent && <th>Posted to</th>}
                  <th className="num">Debit</th>
                  <th className="num">Credit</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr className="opening-row">
                  <td className="date-col">{from ? formatDate(from) : ''}</td>
                  <td />
                  <td>Opening balance</td>
                  {isParent && <td />}
                  <td />
                  <td />
                  <td className="num">
                    <Amount value={data.openingBalance} />
                  </td>
                </tr>
                {data.lines.length === 0 && (
                  <tr>
                    <td colSpan={isParent ? 7 : 6} className="muted center">
                      No lines in this period.
                    </td>
                  </tr>
                )}
                {data.lines.map((line) => {
                  const postedTo = byId.get(line.accountId)
                  return (
                    <tr key={`${line.entryId}-${line.lineNo}`}>
                      <td className="date-col">{formatDate(line.entryDate)}</td>
                      <td className="num narrow">
                        <Link to={`/journal/${line.entryId}`}>#{line.entryId}</Link>
                      </td>
                      <td>{line.description}</td>
                      {isParent && (
                        <td className="posted-to">
                          <span className="code">{line.accountCode}</span>{' '}
                          {postedTo ? name(postedTo.nameEn, postedTo.nameKa) : ''}
                        </td>
                      )}
                      <td className="num">
                        <Amount value={line.debit} blankZero />
                      </td>
                      <td className="num">
                        <Amount value={line.credit} blankZero />
                      </td>
                      <td className="num">
                        <Amount value={line.runningBalance} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="grand-total">
                  <th colSpan={isParent ? 4 : 3}>Totals and closing balance</th>
                  <th className="num">
                    <Amount value={data.totalDebit} />
                  </th>
                  <th className="num">
                    <Amount value={data.totalCredit} />
                  </th>
                  <th className="num">
                    <Amount value={data.closingBalance} />
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
