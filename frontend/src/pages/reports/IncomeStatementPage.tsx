import { useState } from 'react'
import { paths } from '../../api/endpoints'
import type { IncomeStatement } from '../../api/types'
import { Amount } from '../../components/Amount'
import { ErrorAlert, LoadingBlock } from '../../components/Feedback'
import { downloadCsv } from '../../lib/csv'
import { formatDate, todayIso } from '../../lib/dates'
import { toTetri } from '../../lib/money'
import { useApi } from '../../lib/useApi'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { DateField, LevelControl, Presets, PrintHeader, ReportActions, ReportToolbar, Toggle } from './controls'
import { sectionsToCsv } from './csvRows'
import { periodFrom, periodPresets, parseLevel } from './presets'
import { SectionRows } from './SectionRows'
import { useReportParams } from './useReportParams'

export default function IncomeStatementPage() {
  useDocumentTitle('Income statement')
  const [today] = useState(todayIso)
  const [params, update] = useReportParams()
  const from = periodFrom(params.get('from'), today)
  const to = params.get('to') || today
  const includeZero = params.get('zero') === '1'
  const level = parseLevel(params.get('level'))
  const badRange = from !== null && from > to

  const { data, error, loading, reload } = useApi<IncomeStatement>(badRange ? null : paths.incomeStatement(from, to, includeZero))
  const period = `${from ? formatDate(from) : 'First entry'} – ${formatDate(to)}`
  const linkFor = (accountId: number) =>
    `/reports/general-ledger?accountId=${accountId}&from=${from ?? 'all'}&to=${to}`

  function exportCsv() {
    if (!data) return
    downloadCsv(`income-statement-${from ?? 'start'}-to-${to}.csv`, [
      ['Section', 'Code', 'Account (English)', 'Account (Georgian)', 'Amount'],
      ...sectionsToCsv('Income statement', data.sections),
      [],
      ['', '', 'Total income', '', toTetri(data.totalIncome)],
      ['', '', 'Total expenses', '', toTetri(data.totalExpenses)],
      ['', '', 'Net profit', '', toTetri(data.netProfit)],
    ])
  }

  const net = data ? toTetri(data.netProfit) : 0n

  return (
    <>
      <ReportToolbar>
        <DateField label="From" value={from ?? ''} onChange={(value) => update({ from: value || 'all' })} />
        <DateField label="To" value={to} onChange={(value) => update({ to: value === today ? null : value })} />
        <Presets
          presets={periodPresets(today)}
          isActive={(preset) => periodFrom(preset.values.from ?? null, today) === from && (preset.values.to ?? today) === to}
          onPick={(preset) => update(preset.values)}
        />
        <LevelControl value={level} onChange={(next) => update({ level: next === null ? null : String(next) })} />
        <Toggle label="Show accounts with no entries" checked={includeZero} onChange={(on) => update({ zero: on ? '1' : null })} />
        <ReportActions onCsv={exportCsv} disabled={!data} />
      </ReportToolbar>
      <PrintHeader title="Income statement" period={period} />

      {badRange && <p className="field-error">“From” must not be after “To”.</p>}
      {error && <ErrorAlert error={error} onRetry={reload} />}
      {!data && loading && <LoadingBlock />}
      {data && (
        <div className={loading ? 'card report-card statement is-refreshing' : 'card report-card statement'}>
          <div className="report-heading">
            <div>
              <h2>Income statement</h2>
              <p className="muted">{period}. Profit and loss for the period.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table report-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <SectionRows sections={data.sections} level={level} linkFor={linkFor} />
              <tfoot>
                <tr>
                  <th>Total income</th>
                  <td className="num">
                    <Amount value={data.totalIncome} />
                  </td>
                </tr>
                <tr>
                  <th>Total expenses</th>
                  <td className="num">
                    <Amount value={data.totalExpenses} />
                  </td>
                </tr>
                <tr className="grand-total">
                  <th>{net < 0n ? 'Net loss' : 'Net profit'}</th>
                  <td className="num">
                    <Amount value={net} className={net < 0n ? 'loss' : 'profit'} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="table-footnote">
            Sections 8000 and 9000 hold both income and expenses, so their totals are net figures. Total income and
            total expenses add up every account by its own type.
          </p>
        </div>
      )}
    </>
  )
}
