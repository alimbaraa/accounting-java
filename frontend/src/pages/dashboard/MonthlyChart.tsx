import { useState } from 'react'
import { Link } from 'react-router'
import { Amount } from '../../components/Amount'
import { EmptyState } from '../../components/Feedback'
import { Icon } from '../../components/Icon'
import { barPath, formatTick, niceScale, tooltipLeft } from '../../lib/chart'
import { MONTH_NAMES } from '../../lib/dates'
import { formatTetri } from '../../lib/money'
import type { MonthTotals } from '../../lib/monthly'
import { useElementWidth } from '../../lib/useElementWidth'

type Props = {
  data: MonthTotals[]
  year: number
  years: number[]
  onYearChange: (year: number) => void
}

const HEIGHT = 260 // includes the month labels under the plot, so the card never scrolls
const MARGIN = { top: 12, right: 8, bottom: 28, left: 56 }
const BAR_MAX = 24
const TOOLTIP_WIDTH = 190 // matches .chart-tooltip in index.css
const GAP = 2 // surface gap between the two bars of a month
const SERIES = [
  { key: 'income', label: 'Income', color: 'var(--series-1)' },
  { key: 'expenses', label: 'Expenses', color: 'var(--series-2)' },
] as const

/** Pixels need floats; money is still exact everywhere else. */
const lari = (tetri: bigint) => Number(tetri) / 100

/** Grouped columns: income and expenses for each month of one year, with a table view. */
export function MonthlyChart({ data, year, years, onYearChange }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const [view, setView] = useState<'chart' | 'table'>('chart')

  const empty = data.every((month) => month.income === 0n && month.expenses === 0n)
  const values = data.flatMap((month) => [lari(month.income), lari(month.expenses)])
  const scale = niceScale(Math.min(0, ...values), Math.max(0, ...values))
  const compact = Math.max(...scale.ticks.map(Math.abs)) >= 10_000

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right)
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const y = (value: number) => MARGIN.top + plotHeight * (1 - (value - scale.min) / (scale.max - scale.min))
  const band = plotWidth / 12
  const barWidth = Math.max(2, Math.min(BAR_MAX, (band - 12 - GAP) / 2))
  const baseline = y(0)

  const hovered = hover === null ? null : data[hover]
  const tooltipX = hover === null ? 0 : tooltipLeft(MARGIN.left + band * hover, band, width, TOOLTIP_WIDTH)

  return (
    <section className="card chart-card" aria-labelledby="monthly-heading">
      <header className="card-header">
        <div>
          <h2 id="monthly-heading">Income and expenses by month</h2>
          {view === 'chart' && !empty && (
            <ul className="legend" aria-label="Legend">
              {SERIES.map((series) => (
                <li key={series.key}>
                  <span className="swatch" style={{ background: series.color }} />
                  {series.label}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card-header-actions">
          {years.length > 1 && (
            <select className="input input-sm" value={year} onChange={(e) => onYearChange(Number(e.target.value))} aria-label="Year">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
          <div className="segmented" role="group" aria-label="Show as">
            <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')} title="Chart">
              <Icon name="chart" size={14} />
              <span className="sr-only">Chart</span>
            </button>
            <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')} title="Table">
              <Icon name="table" size={14} />
              <span className="sr-only">Table</span>
            </button>
          </div>
        </div>
      </header>

      {empty ? (
        <EmptyState
          icon="chart"
          title={`Nothing posted to income or expense accounts in ${year}`}
          action={
            <Link to="/journal/new" className="btn btn-sm">
              New entry
            </Link>
          }
        />
      ) : view === 'table' ? (
        <div className="table-wrap">
          <table className="table compact-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="num">Income</th>
                <th className="num">Expenses</th>
                <th className="num">Net</th>
              </tr>
            </thead>
            <tbody>
              {data.map((month) => (
                <tr key={month.month}>
                  <td>
                    {MONTH_NAMES[month.month - 1]} {year}
                  </td>
                  <td className="num">
                    <Amount value={month.income} />
                  </td>
                  <td className="num">
                    <Amount value={month.expenses} />
                  </td>
                  <td className="num">
                    <Amount value={month.income - month.expenses} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart" ref={ref} style={{ height: HEIGHT }}>
          {width > 0 && (
            <svg width={width} height={HEIGHT} role="group" aria-label={`Income and expenses by month in ${year}`}>
              {/* gridlines and y-axis labels */}
              {scale.ticks.map((tick) => (
                <g key={tick}>
                  {tick !== 0 && <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} className="gridline" />}
                  <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="axis-label">
                    {formatTick(tick, compact)}
                  </text>
                </g>
              ))}

              {data.map((month, index) => {
                const left = MARGIN.left + band * index
                const groupLeft = left + (band - (barWidth * 2 + GAP)) / 2
                const label = `${MONTH_NAMES[index]} ${year}: income ${formatTetri(month.income)}, expenses ${formatTetri(month.expenses)}`
                return (
                  <g
                    key={month.month}
                    tabIndex={0}
                    aria-label={label}
                    className="chart-band"
                    onPointerEnter={() => setHover(index)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(index)}
                    onBlur={() => setHover(null)}
                  >
                    {/* the hit area is the whole month, much bigger than the bars */}
                    <rect x={left} y={MARGIN.top} width={band} height={plotHeight} className={hover === index ? 'band-hit active' : 'band-hit'} />
                    {SERIES.map((series, s) => (
                      <path
                        key={series.key}
                        d={barPath(groupLeft + s * (barWidth + GAP), barWidth, baseline, y(lari(month[series.key])))}
                        fill={series.color}
                      />
                    ))}
                    <text x={left + band / 2} y={HEIGHT - 8} textAnchor="middle" className="axis-label">
                      {MONTH_NAMES[index]}
                    </text>
                  </g>
                )
              })}

              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={baseline} y2={baseline} className="baseline" />
            </svg>
          )}

          {hovered && (
            <div
              className="chart-tooltip"
              style={{ left: tooltipX, top: MARGIN.top }}
            >
              <div className="tooltip-title">
                {MONTH_NAMES[hovered.month - 1]} {year}
              </div>
              {SERIES.map((series) => (
                <div key={series.key} className="tooltip-row">
                  <span className="line-key" style={{ background: series.color }} />
                  <strong>{formatTetri(hovered[series.key])}</strong>
                  <span>{series.label}</span>
                </div>
              ))}
              <div className="tooltip-row tooltip-net">
                <span className="line-key" />
                <strong>{formatTetri(hovered.income - hovered.expenses)}</strong>
                <span>Net</span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
