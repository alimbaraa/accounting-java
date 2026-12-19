import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from './auth-context'

/** Pages inside this need a login. Without one you go to /login, and come back here after. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const location = useLocation()
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return children
}

/** The login and register pages: a logged-in user is sent to the app instead. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from
  if (session) return <Navigate to={from ?? '/'} replace />
  return children
}
