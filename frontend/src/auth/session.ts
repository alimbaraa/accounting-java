// The login token lives in localStorage, so a page refresh keeps you logged in.
// (Known trade-off: an XSS bug could read it. Planned hardening: an httpOnly cookie.)
import { decodeJwt } from '../lib/jwt'

export const TOKEN_KEY = 'accessToken'

export type Session = {
  token: string
  userId: number
  email: string
  /** When the token stops working, in milliseconds since 1970 (like Date.now()). */
  expiresAt: number
}

/** Turns a token into a Session, or null if it is malformed or already expired. */
export function sessionFromToken(token: string, now: number = Date.now()): Session | null {
  const claims = decodeJwt(token)
  if (!claims || typeof claims.exp !== 'number' || typeof claims.sub !== 'string') return null
  const expiresAt = claims.exp * 1000
  if (expiresAt <= now) return null
  return {
    token,
    userId: Number(claims.sub),
    email: typeof claims.email === 'string' ? claims.email : '',
    expiresAt,
  }
}

export function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null // storage blocked (e.g. strict privacy mode)
  }
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

/** The session stored by an earlier visit, if its token is still valid. */
export function loadSession(): Session | null {
  const token = readToken()
  if (!token) return null
  const session = sessionFromToken(token)
  if (!session) clearToken()
  return session
}
