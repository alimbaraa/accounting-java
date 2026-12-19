// Helpers for page tests: render the real app in memory, and fake the backend.
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../auth/AuthProvider'
import { TOKEN_KEY } from '../auth/session'
import { ToastProvider } from '../components/ToastProvider'
import { LanguageProvider } from '../i18n/LanguageProvider'
import { fakeToken } from './fixtures'

/** Renders the whole app at a URL, with the same providers as main.tsx. */
export function renderApp(url = '/') {
  const user = userEvent.setup()
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </MemoryRouter>,
  )
  return { user, ...view }
}

/** Starts the test logged in, as if an earlier visit had saved a token. */
export function logIn(token = fakeToken()) {
  localStorage.setItem(TOKEN_KEY, token)
}

export type ApiCall = { method: string; path: string; body: unknown }

/** What the fake backend answers. A string body is sent as is (to test exact JSON numbers). */
export type ApiReply = { status?: number; body?: unknown }

/**
 * Replaces fetch with a fake backend. The handler sees every request (path without /api)
 * and returns the reply; a request it doesn't handle gets a 404 that names it.
 */
export function mockApi(handler: (call: ApiCall) => ApiReply | undefined) {
  const calls: ApiCall[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const call: ApiCall = {
      method: init?.method ?? 'GET',
      path: url.replace(/^\/api/, ''),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    }
    calls.push(call)
    const reply = handler(call) ?? { status: 404, body: { detail: `No fake for ${call.method} ${call.path}` } }
    const text = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body ?? null)
    return new Response(text, { status: reply.status ?? 200, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}
