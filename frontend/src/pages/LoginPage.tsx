import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/auth-context'
import { Alert, Spinner } from '../components/Feedback'
import { Field } from '../components/Field'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { AuthLayout } from './AuthLayout'

type LocationState = { from?: string } | null

export default function LoginPage() {
  useDocumentTitle('Log in')
  const { login, lastLogout } = useAuth()
  const navigate = useNavigate()
  const state = useLocation().state as LocationState
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate(state?.from ?? '/', { replace: true }) // back to the page that asked for a login
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Log in to see your books.">
      {lastLogout === 'expired' && !error && (
        <Alert kind="info">Your session expired. Please log in again.</Alert>
      )}
      {error && <Alert kind="error">{error}</Alert>}
      <form className="auth-form" onSubmit={onSubmit}>
        <Field label="Email">
          <input
            className="input"
            type="email"
            autoComplete="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password">
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy && <Spinner small />}
          Log in
        </button>
      </form>
      <p className="auth-switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  )
}
