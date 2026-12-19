import { describe, expect, it } from 'vitest'
import { decodeJwt } from '../lib/jwt'
import { fakeToken } from '../test/fixtures'
import { TOKEN_KEY, loadSession, sessionFromToken } from './session'

describe('sessionFromToken', () => {
  it('reads the user id, email and expiry time', () => {
    const now = Date.now()
    const session = sessionFromToken(fakeToken({ sub: '12', email: 'nika@test.com', expiresInSeconds: 3600 }), now)
    expect(session).toMatchObject({ userId: 12, email: 'nika@test.com' })
    expect(session!.expiresAt).toBeGreaterThan(now + 3_500_000)
  })

  it('refuses an expired token', () => {
    expect(sessionFromToken(fakeToken({ expiresInSeconds: -1 }))).toBeNull()
  })

  it('refuses something that is not a JWT', () => {
    expect(sessionFromToken('not-a-token')).toBeNull()
    expect(sessionFromToken('a.b.c')).toBeNull()
  })
})

describe('decodeJwt', () => {
  it('decodes UTF-8 claims (an email may contain Georgian letters)', () => {
    expect(decodeJwt(fakeToken({ email: 'ნიკა@test.ge' }))?.email).toBe('ნიკა@test.ge')
  })
})

describe('loadSession', () => {
  it('forgets a stored token that has already expired', () => {
    localStorage.setItem(TOKEN_KEY, fakeToken({ expiresInSeconds: -60 }))
    expect(loadSession()).toBeNull()
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull()
  })

  it('keeps a valid one', () => {
    localStorage.setItem(TOKEN_KEY, fakeToken({ email: 'nika@test.com' }))
    expect(loadSession()?.email).toBe('nika@test.com')
  })
})
