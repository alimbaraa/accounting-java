import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { useAuth } from '../auth/auth-context'
import { Alert, Spinner } from '../components/Feedback'
import { Field } from '../components/Field'
import { useToast } from '../components/toast-context'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { AuthLayout } from './AuthLayout'

type Errors = { email?: string; password?: string; confirm?: string }

// Same rules as RegisterRequest on the backend (@Email, @Size(min = 8, max = 72)).
// 72 is BCrypt's limit: it ignores everything after the 72nd byte.
function validate(email: string, password: string, confirm: string): Errors {
  const errors: Errors = {}
  if (!email.trim()) errors.email = 'Enter your email.'
  else if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) errors.email = 'This doesn’t look like an email address.'
  if (password.length < 8) errors.password = 'Use at least 8 characters.'
  else if (new TextEncoder().encode(password).length > 72) errors.password = 'Use at most 72 characters.'
  if (confirm !== password) errors.confirm = 'The passwords don’t match.'
  return errors
}

export default function RegisterPage() {
  useDocumentTitle('Create an account')
  const { register } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const errors = submitted ? { ...validate(email, password, confirm), ...serverErrors } : serverErrors

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setServerErrors({})
    setFormError(null)
    if (Object.keys(validate(email, password, confirm)).length > 0) return

    setBusy(true)
    try {
      await register(email.trim(), password)
      toast.show('Welcome! Your Georgian chart of accounts is ready.')
      navigate('/', { replace: true })
    } catch (err) {
      setBusy(false)
      if (err instanceof ApiError && err.status === 409) setServerErrors({ email: err.message })
      else if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setServerErrors({ email: err.fieldErrors.email, password: err.fieldErrors.password })
      } else setFormError(errorMessage(err))
    }
  }

  return (
    <AuthLayout
      title="Create an account"
      subtitle="You get your own copy of the 206-account Georgian chart, in English and Georgian."
    >
      {formError && <Alert kind="error">{formError}</Alert>}
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <Field label="Email" error={errors.email}>
          <input
            className="input"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setServerErrors((s) => ({ ...s, email: undefined }))
            }}
          />
        </Field>
        <Field label="Password" hint="8 to 72 characters." error={errors.password}>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Repeat password" error={errors.confirm}>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy && <Spinner small />}
          Create account
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}
