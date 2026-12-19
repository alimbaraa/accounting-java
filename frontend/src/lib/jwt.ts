export type JwtClaims = {
  sub?: string
  email?: string
  exp?: number
  iat?: number
  iss?: string
  [claim: string]: unknown
}

/**
 * Reads the claims (the middle part) of a JWT WITHOUT checking its signature.
 * That's fine here: the browser only uses them to show the email and to know when
 * to log out. Spring checks the signature on every single request.
 */
export function decodeJwt(token: string): JwtClaims | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    // base64url -> base64, then bytes -> UTF-8 text (an email may contain non-ASCII letters)
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes))
    return claims !== null && typeof claims === 'object' ? (claims as JwtClaims) : null
  } catch {
    return null
  }
}
