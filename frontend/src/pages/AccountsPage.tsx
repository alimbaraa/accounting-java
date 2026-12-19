import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { paths } from '../api/endpoints'
import type { Account, AccountType, TrialBalance } from '../api/types'
import { Amount } from '../components/Amount'
import { TypeBadge } from '../components/Badges'
import { EmptyState, ErrorAlert, LoadingBlock } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/toast-context'
import { useLanguage } from '../i18n/language-context'
import { accountMatches, addSubAccountBlockedReason } from '../lib/accounts'
import { formatDate, todayIso } from '../lib/dates'
import { toTetri } from '../lib/money'
import { ancestorIds, buildTree, flattenTree, matchesWithAncestors, parentIds } from '../lib/tree'
import { useApi } from '../lib/useApi'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { AddAccountDialog } from './accounts/AddAccountDialog'

const NO_ACCOUNTS: Account[] = []

const TYPE_FILTERS: { value: AccountType | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ASSET', label: 'Assets' },
  { value: 'LIABILITY', label: 'Liabilities' },
  { value: 'EQUITY', label: 'Equity' },
  { value: 'REVENUE', label: 'Revenue' },
  { value: 'EXPENSE', label: 'Expenses' },
]

export default function AccountsPage() {
  useDocumentTitle('Chart of accounts')
  const [today] = useState(todayIso)
  const { lang, name, otherName } = useLanguage()
  const toast = useToast()
  const accounts = useApi<Account[]>(paths.accounts())
  // Balances come from the trial balance: one request for every account's rolled-up total.
  const balances = useApi<TrialBalance>(paths.trialBalance(today, false))

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<AccountType | 'ALL'>('ALL')
  const [expanded, setExpanded] = useState<Set<number> | null>(null) // null = top level open
  const [adding, setAdding] = useState<Account | null>(null)
  const [highlight, setHighlight] = useState<number | null>(null)

  const list = accounts.data ?? NO_ACCOUNTS
  const roots = useMemo(() => buildTree(list), [list])
  const withChildren = useMemo(() => parentIds(list), [list])
  const defaultExpanded = useMemo(() => new Set(roots.map((node) => node.item.id)), [roots])
  const open = expanded ?? defaultExpanded

  const balanceById = useMemo(
    () => new Map((balances.data?.rows ?? []).map((row) => [row.accountId, toTetri(row.balance)])),
    [balances.data],
  )

  // While searching or filtering, show the matches plus their ancestors, all expanded.
  const filtering = query.trim() !== '' || typeFilter !== 'ALL'
  const isMatch = useCallback(
    (account: Account) => accountMatches(account, query) && (typeFilter === 'ALL' || account.type === typeFilter),
    [query, typeFilter],
  )
  const shown = useMemo(() => (filtering ? matchesWithAncestors(list, isMatch) : null), [filtering, list, isMatch])
  const rows = useMemo(
    () =>
      flattenTree(
        roots,
        (node) => shown !== null || open.has(node.item.id),
        (node) => shown === null || shown.has(node.item.id),
      ),
    [roots, open, shown],
  )

  // After creating an account, scroll to it and let the highlight fade.
  useEffect(() => {
    if (highlight === null) return
    const row = document.getElementById(`account-${highlight}`)
    if (!row) return
    row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const timer = window.setTimeout(() => setHighlight(null), 2600)
    return () => window.clearTimeout(timer)
  }, [highlight, rows])

  function toggle(id: number) {
    setExpanded((previous) => {
      const next = new Set(previous ?? defaultExpanded)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function onCreated(account: Account) {
    setAdding(null)
    setQuery('')
    setTypeFilter('ALL')
    setExpanded((previous) => {
      const next = new Set(previous ?? defaultExpanded)
      for (const id of ancestorIds([...list, account], account.id)) next.add(id)
      return next
    })
    setHighlight(account.id)
    toast.show(`Created ${account.code} ${name(account.nameEn, account.nameKa)}`)
    accounts.reload()
  }

  if (accounts.error && !accounts.data) {
    return (
      <>
        <PageHeader title="Chart of accounts" />
        <ErrorAlert error={accounts.error} onRetry={accounts.reload} />
      </>
    )
  }
  if (!accounts.data) return <LoadingBlock label="Loading your chart of accounts…" />

  const customCount = list.filter((account) => !account.system).length

  return (
    <>
      <PageHeader
        title="Chart of accounts"
        subtitle={
          <>
            {list.length} accounts · {customCount} custom · balances as of {formatDate(today)}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => setExpanded(new Set(withChildren))} disabled={filtering}>
              Expand all
            </button>
            <button type="button" className="btn" onClick={() => setExpanded(new Set())} disabled={filtering}>
              Collapse all
            </button>
          </>
        }
      />

      {balances.error && <ErrorAlert title="Balances couldn’t be loaded" error={balances.error} onRetry={balances.reload} />}

      <div className="card">
        <div className="toolbar">
          <label className="search">
            <Icon name="search" />
            <span className="sr-only">Search accounts</span>
            <input
              type="search"
              className="input"
              placeholder="Search by code or name (English or Georgian)"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="chips" role="group" aria-label="Filter by type">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className="chip"
                aria-pressed={typeFilter === filter.value}
                onClick={() => setTypeFilter(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon="search" title="No accounts match">
            Try a code like 1110, or part of a name.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table tree-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th className="hide-sm type-col">Type</th>
                  <th className="num balance-col">Balance</th>
                  <th className="actions-col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ item: account, depth }) => {
                  const isParent = withChildren.has(account.id)
                  const isOpen = shown !== null || open.has(account.id)
                  const balance = balanceById.get(account.id)
                  const hasEntries = !isParent && balance !== undefined
                  const blocked = addSubAccountBlockedReason(account, list, hasEntries)
                  const className = [
                    depth === 0 ? 'group-row' : '',
                    highlight === account.id ? 'flash' : '',
                    shown !== null && !isMatch(account) ? 'context-row' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                  return (
                    <tr key={account.id} id={`account-${account.id}`} className={className || undefined}>
                      <td>
                        {/* the indent comes from CSS, so phones can use a smaller step */}
                        <div className="tree-cell" style={{ '--depth': depth } as CSSProperties}>
                          {isParent ? (
                            <button
                              type="button"
                              className="tree-toggle"
                              aria-expanded={isOpen}
                              aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${account.code}`}
                              onClick={() => toggle(account.id)}
                              disabled={shown !== null}
                            >
                              <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} size={14} />
                            </button>
                          ) : (
                            <span className="tree-spacer" />
                          )}
                          <span className="code">{account.code}</span>
                          <span className="account-name">{name(account.nameEn, account.nameKa)}</span>
                          <span className="alt-name" lang={lang === 'en' ? 'ka' : 'en'}>
                            {otherName(account.nameEn, account.nameKa)}
                          </span>
                          {!account.system && <span className="badge badge-custom">Custom</span>}
                        </div>
                      </td>
                      <td className="hide-sm">
                        <TypeBadge type={account.type} />
                      </td>
                      <td className="num">{balance !== undefined && <Amount value={balance} />}</td>
                      <td className="row-actions">
                        <Link
                          to={`/reports/general-ledger?accountId=${account.id}&from=all`}
                          className="icon-btn"
                          title="General ledger"
                          aria-label={`General ledger of ${account.code}`}
                        >
                          <Icon name="book" />
                        </Link>
                        <button
                          type="button"
                          className="icon-btn"
                          title={blocked ?? 'Add a sub-account'}
                          aria-label={`Add a sub-account under ${account.code}`}
                          aria-disabled={blocked !== null}
                          onClick={() => (blocked ? toast.show(blocked, 'info') : setAdding(account))}
                        >
                          <Icon name="plus" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddAccountDialog parent={adding} accounts={list} onClose={() => setAdding(null)} onCreated={onCreated} />
    </>
  )
}
