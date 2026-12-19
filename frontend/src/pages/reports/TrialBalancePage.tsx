import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { paths } from '../../api/endpoints'
import type { TrialBalance } from '../../api/types'
import { Amount } from '../../components/Amount'
import { BalanceStatus } from '../../components/Badges'
import { EmptyState, ErrorAlert, LoadingBlock } from '../../components/Feedback'
import { useLanguage } from '../../i18n/language-context'
import { downloadCsv } from '../../lib/csv'
import { formatDate, todayIso } from '../../lib/dates'
import { toTetri } from '../../lib/money'
import { depthById } from '../../lib/tree'
import { useApi } from '../../lib/useApi'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { DateField, LevelControl, Presets, PrintHeader, ReportActions, ReportToolbar, Toggle } from './controls'
import { asOfPresets, parseLevel } from './presets'
import { useReportParams } from './useReportParams'

export default function TrialBalancePage() {
  useDocumentTitle('Trial balance')
  const [today] = useState(todayIso)
  const { name } = useLanguage()
  const [params, update] = useReportParams()
  const asOf = params.get('asOf') || today
  const includeZero = params.get('zero') === '1'
  const postingOnly = params.get('view') === 'posting'
  const level = parseLevel(params.get('level'))

  const { data, error, loading, reload } = useApi<TrialBalance>(paths.trialBalance(asOf, includeZero))

  const depths = useMemo(
    () => depthById((data?.rows ?? []).map((row) => ({ id: row.accountId, parentId: row.parentId }))),
    [data],
  )
  const rows = useMemo(
    () =>
      (data?.rows ?? []).filter((row) =>
        postingOnly ? row.leaf : level === null || (depths.get(row.accountId) ?? 0) < level,
      ),
    [data, postingOnly, level, depths],
  )

  function exportCsv() {
    if (!data) return
    downloadCsv(`trial-balance-${asOf}.csv`, [
      ['Code', 'Account (English)', 'Account (Georgian)', 'Type', 'Posting account', 'Debit', 'Credit', 'Balance'],
      ...rows.map((row) => [row.code, row.nameEn, row.nameKa, row.type, row.leaf ? 'yes' : 'no', toTetri(row.debit), toTetri(row.credit), toTetri(row.balance)]),
      [],
      ['', 'Total of posting accounts', '', '', '', toTetri(data.totalDebit), toTetri(data.totalCredit), ''],
    ])
  }

  const ledgerLink = (accountId: number) => `/reports/general-ledger?accountId=${accountId}&from=all&to=${asOf}`

  return (
    <>
      <ReportToolbar>
        <DateField label="As of" value={asOf} onChange={(value) => update({ asOf: value === today ? null : value })} />
        <Presets
          presets={asOfPresets(today)}
          isActive={(preset) => (preset.values.asOf ?? today) === asOf}
          onPick={(preset) => update(preset.values)}
        />
        {!postingOnly && <LevelControl value={level} onChange={(next) => update({ level: next === null ? null : String(next) })} />}
        <Toggle label="Posting accounts only" checked={postingOnly} onChange={(on) => update({ view: on ? 'posting' : null })} />
        <Toggle label="Show accounts with no entries" checked={includeZero} onChange={(on) => update({ zero: on ? '1' : null })} />
        <ReportActions onCsv={exportCsv} disabled={!data} />
      </ReportToolbar>
      <PrintHeader title="Trial balance" period={`As of ${formatDate(asOf)}`} />

      {error && <ErrorAlert error={error} onRetry={reload} />}
      {!data && loading && <LoadingBlock />}
      {data && (
        <div className={loading ? 'card report-card is-refreshing' : 'card report-card'}>
          <div className="report-heading">
            <div>
              <h2>Trial balance</h2>
              <p className="muted">As of {formatDate(data.asOf)}. Parent accounts include their sub-accounts.</p>
            </div>
            <BalanceStatus balanced={data.balanced} okLabel="Debits = credits" badLabel="Debits ≠ credits" />
          </div>
          {data.rows.length === 0 ? (
            <EmptyState
              icon="table"
              title="Nothing posted up to this date"
              action={
                <Link to="/journal/new" className="btn btn-primary">
                  New entry
                </Link>
              }
            >
              Accounts appear here once they have journal lines.
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table report-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th className="num">Debit</th>
                    <th className="num">Credit</th>
                    <th className="num">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const depth = postingOnly ? 0 : (depths.get(row.accountId) ?? 0)
                    return (
                      <tr key={row.accountId} className={row.leaf ? undefined : `parent-row depth-${Math.min(depth, 2)}`}>
                        <td>
                          <Link to={ledgerLink(row.accountId)} className="account-link" style={{ paddingLeft: depth * 18 }}>
                            <span className="code">{row.code}</span> {name(row.nameEn, row.nameKa)}
                          </Link>
                        </td>
                        <td className="num">
                          <Amount value={row.debit} />
                        </td>
                        <td className="num">
                          <Amount value={row.credit} />
                        </td>
                        <td className="num">
                          <Amount value={row.balance} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="grand-total">
                    <th>Total of posting accounts</th>
                    <th className="num">
                      <Amount value={data.totalDebit} />
                    </th>
                    <th className="num">
                      <Amount value={data.totalCredit} />
                    </th>
                    <th />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
