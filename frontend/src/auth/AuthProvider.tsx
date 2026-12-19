import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setUnauthorizedHandler } from '../api/client'
import * as endpoints from '../api/endpoints'
import { AuthContext, type LogoutReason } from './auth-context'
import { TOKEN_KEY, clearToken, loadSession, saveToken, sessionFromToken, type Session } from './session'

// setTimeout can't wait longer than about 24.8 days.
const MAX_TIMEOUT = 2_147_483_647

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [lastLogout, setLastLogout] = useState<LogoutReason | null>(null)

  // No navigate() here: once the session is gone, <RequireAuth> sends the user to /login
  // and remembers the page, so logging in again leads back to it.
  const logout = useCallback((reason?: LogoutReason) => {
    clearToken()
    setLastLogout(reason ?? null)
    setSession(null)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const response = await endpoints.login(email, password)
    const next = sessionFromToken(response.accessToken)
    if (!next) throw new Error('The server sent a token that can’t be used.')
    saveToken(response.accessToken)
    setLastLogout(null)
    setSession(next)
  }, [])

  const register = useCallback(
    async (email: string, password: string) => {
      await endpoints.register(email, password)
      await login(email, password)
    },
    [login],
  )

  // Log out the moment the token expires, instead of waiting for the next failed request.
  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => logout('expired'), Math.min(session.expiresAt - Date.now(), MAX_TIMEOUT))
    return () => window.clearTimeout(timer)
  }, [session, logout])

  // Any API call that gets a 401 with our token means the server no longer accepts it.
  useEffect(() => {
    setUnauthorizedHandler(() => logout('expired'))
    return () => setUnauthorizedHandler(null)
  }, [logout])

  // Logging out (or in) in another tab updates this tab too.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY && event.key !== null) return
      setSession(loadSession())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(
    () => ({ session, lastLogout, login, register, logout }),
    [session, lastLogout, login, register, logout],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}
