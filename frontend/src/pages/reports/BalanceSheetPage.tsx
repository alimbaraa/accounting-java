import { useState } from 'react'
import { paths } from '../../api/endpoints'
import type { BalanceSheet } from '../../api/types'
import { Amount } from '../../components/Amount'
import { BalanceStatus } from '../../components/Badges'
import { ErrorAlert, LoadingBlock } from '../../components/Feedback'
import { downloadCsv } from '../../lib/csv'
import { formatDate, todayIso } from '../../lib/dates'
import { toTetri } from '../../lib/money'
import { useApi } from '../../lib/useApi'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { DateField, LevelControl, Presets, PrintHeader, ReportActions, ReportToolbar, Toggle } from './controls'
import { sectionsToCsv } from './csvRows'
import { asOfPresets, parseLevel } from './presets'
import { SectionRows } from './SectionRows'
import { useReportParams } from './useReportParams'

export default function BalanceSheetPage() {
  useDocumentTitle('Balance sheet')
  const [today] = useState(todayIso)
  const [params, update] = useReportParams()
  const asOf = params.get('asOf') || today
  const includeZero = params.get('zero') === '1'
  const level = parseLevel(params.get('level'))

  const { data, error, loading, reload } = useApi<BalanceSheet>(paths.balanceSheet(asOf, includeZero))
  const linkFor = (accountId: number) => `/reports/general-ledger?accountId=${accountId}&from=all&to=${asOf}`

  function exportCsv() {
    if (!data) return
    downloadCsv(`balance-sheet-${asOf}.csv`, [
      ['Section', 'Code', 'Account (English)', 'Account (Georgian)', 'Amount'],
      ...sectionsToCsv('Assets', data.assets),
      ['Assets', '', 'Total assets', '', toTetri(data.totalAssets)],
      ...sectionsToCsv('Liabilities', data.liabilities),
      ['Liabilities', '', 'Total liabilities', '', toTetri(data.totalLiabilities)],
      ...sectionsToCsv('Equity', data.equity),
      ['Equity', '', 'Profit not yet closed', '', toTetri(data.profitNotYetClosed)],
      ['Equity', '', 'Total equity', '', toTetri(data.totalEquity)],
      ['', '', 'Total liabilities and equity', '', toTetri(data.totalLiabilitiesAndEquity)],
    ])
  }

  return (
    <>
      <ReportToolbar>
        <DateField label="As of" value={asOf} onChange={(value) => update({ asOf: value === today ? null : value })} />
        <Presets
          presets={asOfPresets(today)}
          isActive={(preset) => (preset.values.asOf ?? today) === asOf}
          onPick={(preset) => update(preset.values)}
        />
        <LevelControl value={level} onChange={(next) => update({ level: next === null ? null : String(next) })} />
        <Toggle label="Show accounts with no entries" checked={includeZero} onChange={(on) => update({ zero: on ? '1' : null })} />
        <ReportActions onCsv={exportCsv} disabled={!data} />
      </ReportToolbar>
      <PrintHeader title="Balance sheet" period={`As of ${formatDate(asOf)}`} />

      {error && <ErrorAlert error={error} onRetry={reload} />}
      {!data && loading && <LoadingBlock />}
      {data && (
        <div className={loading ? 'statement is-refreshing' : 'statement'}>
          <div className="report-heading standalone">
            <div>
              <h2>Balance sheet</h2>
              <p className="muted">As of {formatDate(data.asOf)}. What the business owns, and who has a claim on it.</p>
            </div>
            <BalanceStatus balanced={data.balanced} okLabel="Assets = Liabilities + Equity" badLabel="Does not balance" />
          </div>

          <div className="statement-columns">
            <section className="card report-card" aria-labelledby="assets-heading">
              <h3 id="assets-heading" className="column-heading">
                Assets
              </h3>
              <table className="table report-table">
                <SectionRows sections={data.assets} level={level} linkFor={linkFor} />
                <tfoot>
                  <tr className="grand-total">
                    <th>Total assets</th>
                    <td className="num">
                      <Amount value={data.totalAssets} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </section>

            <section className="card report-card" aria-labelledby="claims-heading">
              <h3 id="claims-heading" className="column-heading">
                Liabilities and equity
              </h3>
              <table className="table report-table">
                <SectionRows sections={data.liabilities} level={level} linkFor={linkFor} />
                <tbody>
                  <tr className="subtotal-row">
                    <th>Total liabilities</th>
                    <td className="num">
                      <Amount value={data.totalLiabilities} />
                    </td>
                  </tr>
                </tbody>
                <SectionRows sections={data.equity} level={level} linkFor={linkFor} />
                <tbody>
                  <tr>
                    <td>
                      <span className="indent">Profit not yet closed</span>{' '}
                      <span
                        className="hint-icon"
                        title="All income minus all expenses up to this date. Year-end closing entries would move it into retained earnings (5300)."
                      >
                        ⓘ
                      </span>
                    </td>
                    <td className="num">
                      <Amount value={data.profitNotYetClosed} />
                    </td>
                  </tr>
                  <tr className="subtotal-row">
                    <th>Total equity</th>
                    <td className="num">
                      <Amount value={data.totalEquity} />
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="grand-total">
                    <th>Total liabilities and equity</th>
                    <td className="num">
                      <Amount value={data.totalLiabilitiesAndEquity} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </section>
          </div>
        </div>
      )}
    </>
  )
}
