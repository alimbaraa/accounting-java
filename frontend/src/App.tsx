import { Navigate, Route, Routes } from 'react-router'
import { GuestOnly, RequireAuth } from './auth/RequireAuth'
import Layout from './components/Layout'
import AccountsPage from './pages/AccountsPage'
import DashboardPage from './pages/DashboardPage'
import JournalEntryPage from './pages/JournalEntryPage'
import JournalListPage from './pages/JournalListPage'
import LoginPage from './pages/LoginPage'
import NewJournalEntryPage from './pages/NewJournalEntryPage'
import NotFoundPage from './pages/NotFoundPage'
import RegisterPage from './pages/RegisterPage'
import BalanceSheetPage from './pages/reports/BalanceSheetPage'
import GeneralLedgerPage from './pages/reports/GeneralLedgerPage'
import IncomeStatementPage from './pages/reports/IncomeStatementPage'
import ReportsLayout from './pages/reports/ReportsLayout'
import TrialBalancePage from './pages/reports/TrialBalancePage'

// The route table: which URL shows which page. Like @GetMapping, but for screens.
export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />

      {/* Everything below needs a login and shares the top bar from <Layout />. */}
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="journal" element={<JournalListPage />} />
        <Route path="journal/new" element={<NewJournalEntryPage />} />
        <Route path="journal/:id" element={<JournalEntryPage />} />
        <Route path="reports" element={<ReportsLayout />}>
          <Route index element={<Navigate to="trial-balance" replace />} />
          <Route path="trial-balance" element={<TrialBalancePage />} />
          <Route path="general-ledger" element={<GeneralLedgerPage />} />
          <Route path="income-statement" element={<IncomeStatementPage />} />
          <Route path="balance-sheet" element={<BalanceSheetPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
