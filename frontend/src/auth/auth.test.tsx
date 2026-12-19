import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeToken } from '../test/fixtures'
import { logIn, mockApi, renderApp } from '../test/utils'
import { TOKEN_KEY } from './session'

describe('logging in', () => {
  it('sends a visitor to the login page, then back to the page they wanted', async () => {
    const token = fakeToken({ email: 'nika@test.com' })
    const { calls } = mockApi(({ method, path }) => {
      if (method === 'POST' && path === '/auth/login') return { body: { accessToken: token, tokenType: 'Bearer' } }
      if (path.startsWith('/journal-entries')) return { body: [] }
    })
    const { user } = renderApp('/journal')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'nika@test.com')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Journal' })).toBeInTheDocument()
    expect(calls[0]).toEqual({
      method: 'POST',
      path: '/auth/login',
      body: { email: 'nika@test.com', password: 'password123' },
    })
    expect(localStorage.getItem(TOKEN_KEY)).toBe(token)
    expect(screen.getByText('nika@test.com')).toBeInTheDocument()
  })

  it('shows the server’s message for a wrong password', async () => {
    mockApi(({ path }) =>
      path === '/auth/login' ? { status: 401, body: { status: 401, detail: 'Invalid email or password' } } : undefined,
    )
    const { user } = renderApp('/login')

    await user.type(screen.getByLabelText('Email'), 'nika@test.com')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull()
  })

  it('logs out when the server stops accepting the token', async () => {
    logIn()
    mockApi(({ path }) => (path.startsWith('/journal-entries') ? { status: 401, body: {} } : undefined))
    renderApp('/journal')

    expect(await screen.findByText(/Your session expired/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull()
  })

  it('does not use a stored token that has already expired', () => {
    logIn(fakeToken({ expiresInSeconds: -60 }))
    mockApi(() => undefined)
    renderApp('/accounts')

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('sends a logged-in user away from the login page', async () => {
    logIn()
    mockApi(({ path }) => (path.startsWith('/journal-entries') ? { body: [] } : undefined))
    renderApp('/login')

    expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })
})
