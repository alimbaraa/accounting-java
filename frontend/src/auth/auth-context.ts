import { createContext, useContext } from 'react'
import type { Session } from './session'

export type LogoutReason = 'expired'

export type AuthValue = {
  session: Session | null
  /** Why the last logout happened, so the login page can say "your session expired". */
  lastLogout: LogoutReason | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: (reason?: LogoutReason) => void
}

export const AuthContext = createContext<AuthValue | null>(null)

/** The logged-in user and the login/logout actions. Like Spring's SecurityContextHolder, for the UI. */
export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
