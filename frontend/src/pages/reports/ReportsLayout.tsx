import { NavLink, Outlet } from 'react-router'
import { PageHeader } from '../../components/PageHeader'

export default function ReportsLayout() {
  return (
    <>
      <div className="no-print">
        <PageHeader title="Reports" subtitle="Computed live from your journal lines on every request; nothing is stored." />
      </div>
      <nav className="tabs no-print" aria-label="Reports">
        <NavLink to="trial-balance">Trial balance</NavLink>
        <NavLink to="general-ledger">General ledger</NavLink>
        <NavLink to="income-statement">Income statement</NavLink>
        <NavLink to="balance-sheet">Balance sheet</NavLink>
      </nav>
      <Outlet />
    </>
  )
}
