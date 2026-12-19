import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { paths } from '../api/endpoints'
import type { Account, BalanceSheet, IncomeStatement, JournalEntry } from '../api/types'
import { Amount } from '../components/Amount'
import { BalanceStatus } from '../components/Badges'
import { EmptyState, ErrorAlert } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { formatDate, startOfYear, todayIso, yearOf } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { monthlyIncomeAndExpenses } from '../lib/monthly'
import { useApi } from '../lib/useApi'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { MonthlyChart } from './dashboard/MonthlyChart'
import { StatTile } from './dashboard/StatTile'

const RECENT = 6

export default function DashboardPage() {
  useDocumentTitle('Dashboard')
  const [today] = useState(todayIso)
  const thisYear = yearOf(today)
  const [chartYear, setChartYear] = useState(thisYear)

  const accounts = useApi<Account[]>(paths.accounts())
  const entries = useApi<JournalEntry[]>(paths.journalEntries())
  const sheet = useApi<BalanceSheet>(paths.balanceSheet(today, false))
  const income = useApi<IncomeStatement>(paths.incomeStatement(startOfYear(today), today, false))

  const typeOf = useMemo(() => new Map((accounts.data ?? []).map((account) => [account.id, account.type])), [accounts.data])
  const monthly = useMemo(
    () => (entries.data && accounts.data ? monthlyIncomeAndExpenses(entries.data, typeOf, chartYear) : null),
    [entries.data, accounts.data, typeOf, chartYear],
  )
  const years = useMemo(() => {
    const set = new Set([thisYear, ...(entries.data ?? []).map((entry) => yearOf(entry.entryDate))])
    return [...set].sort((a, b) => b - a)
  }, [entries.data, thisYear])
  // entry id -> id of the entry that reverses it
  const reversedBy = useMemo(
    () =>
      new Map(
        (entries.data ?? [])
          .filter((entry) => entry.reversalOfId !== null)
          .map((entry) => [entry.reversalOfId as number, entry.id]),
      ),
    [entries.data],
  )

  const failed = [accounts, entries, sheet, income].find((state) => state.error)
  const retryAll = () => [accounts, entries, sheet, income].forEach((state) => state.error && state.reload())
  const noEntries = entries.data?.length === 0

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Your books as of ${formatDate(today)}`}
        actions={
          <Link to="/journal/new" className="btn btn-primary">
            <Icon name="plus" /> New entry
          </Link>
        }
      />

      {failed?.error && <ErrorAlert error={failed.error} onRetry={retryAll} />}
      {noEntries && <GettingStarted accountCount={accounts.data?.length} />}

      <section className="kpi-row" aria-label="Key figures">
        <StatTile
          label={`Net profit ${thisYear}`}
          value={income.data?.netProfit}
          signed
          to="/reports/income-statement"
          detail={
            income.data && (
              <>
                Income {formatMoney(income.data.totalIncome)} · Expenses {formatMoney(income.data.totalExpenses)}
              </>
            )
          }
        />
        <StatTile label="Total assets" value={sheet.data?.totalAssets} to="/reports/balance-sheet" detail="Everything the business owns" />
        <StatTile label="Total liabilities" value={sheet.data?.totalLiabilities} to="/reports/balance-sheet" detail="What it owes to others" />
        <StatTile label="Equity" value={sheet.data?.totalEquity} to="/reports/balance-sheet" detail="Including profit not yet closed" />
      </section>
      {sheet.data && (
        <p className="kpi-status">
          <BalanceStatus balanced={sheet.data.balanced} okLabel="Assets = Liabilities + Equity" badLabel="The balance sheet does not balance" />
        </p>
      )}

      <div className="dashboard-grid">
        {monthly ? (
          <MonthlyChart data={monthly} year={chartYear} years={years} onYearChange={setChartYear} />
        ) : (
          <section className="card chart-card">
            <div className="chart-placeholder" />
          </section>
        )}

        <section className="card recent-card" aria-labelledby="recent-heading">
          <header className="card-header">
            <h2 id="recent-heading">Recent entries</h2>
            <Link to="/journal" className="small">
              View all
            </Link>
          </header>
          {entries.data && entries.data.length === 0 && <EmptyState icon="book" title="No entries yet" />}
          <ul className="recent-list">
            {(entries.data ?? []).slice(0, RECENT).map((entry) => {
              const reversal = reversedBy.get(entry.id)
              return (
                <li key={entry.id} className={reversal ? 'is-reversed' : undefined}>
                  <Link to={`/journal/${entry.id}`}>
                    <span className="recent-main">
                      <span className="recent-description">{entry.description}</span>
                      <span className="recent-meta">
                        #{entry.id} · {formatDate(entry.entryDate)}
                        {entry.reversalOfId !== null && ` · reverses #${entry.reversalOfId}`}
                        {reversal && ` · reversed by #${reversal}`}
                      </span>
                    </span>
                    <Amount value={entry.total} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </>
  )
}

function GettingStarted({ accountCount }: { accountCount?: number }) {
  const steps = [
    {
      to: '/accounts',
      title: 'Look through your chart of accounts',
      text: `${accountCount ?? 206} Georgian accounts, in English and Georgian.`,
    },
    { to: '/accounts', title: 'Add sub-accounts', text: 'For example one per bank account: 1210 → 1210 0001 TBC Bank GEL.' },
    { to: '/journal/new', title: 'Post your first journal entry', text: 'A sale, a purchase, a salary payment: debits equal credits.' },
    { to: '/reports', title: 'Read the reports', text: 'Trial balance, ledger, income statement and balance sheet update instantly.' },
  ]
  return (
    <section className="card getting-started" aria-labelledby="start-heading">
      <h2 id="start-heading">Getting started</h2>
      <ol>
        {steps.map((step) => (
          <li key={step.title}>
            <Link to={step.to}>{step.title}</Link>
            <span className="muted">{step.text}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
