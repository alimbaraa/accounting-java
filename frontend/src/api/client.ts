// One place for every call to the Spring Boot API. It adds the JWT, keeps money exact,
// turns error responses into ApiError, and reports an expired login.
// Calls go to /api/... on our own origin; the Vite proxy forwards them to Spring on 8080.
import { readToken } from '../auth/session'
import { parseJsonExact } from '../lib/json'

/** Spring's ProblemDetail JSON: {"status":409,"detail":"...","errors":{"field":"message"}} */
type Problem = { detail?: unknown; errors?: unknown }

export class ApiError extends Error {
  readonly status: number
  /** Field messages from @Valid, e.g. { "lines[0].debit": "numeric value out of bounds" } */
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

// AuthProvider registers what to do when the server stops accepting our token.
let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const token = readToken()
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Can’t reach the server. Check that the backend is running.')
  }

  // We sent a token and Spring still says 401: it expired or was revoked.
  // (A 401 WITHOUT a token, like a wrong password, is an ordinary error below.)
  if (response.status === 401 && token) {
    if (onUnauthorized) onUnauthorized()
    else window.location.assign('/login')
    throw new ApiError(401, 'Your session has expired. Please log in again.')
  }

  const text = await response.text()
  if (!response.ok) {
    const problem = parseProblem(text)
    throw new ApiError(
      response.status,
      typeof problem?.detail === 'string' ? problem.detail : fallbackMessage(response.status),
      isStringMap(problem?.errors) ? problem.errors : {},
    )
  }
  return (text ? parseJsonExact(text) : undefined) as T
}

function parseProblem(text: string): Problem | null {
  try {
    const value: unknown = JSON.parse(text)
    return value !== null && typeof value === 'object' ? (value as Problem) : null
  } catch {
    return null // not JSON, e.g. the dev proxy's own error page
  }
}

function isStringMap(value: unknown): value is Record<string, string> {
  return value !== null && typeof value === 'object' && Object.values(value).every((v) => typeof v === 'string')
}

function fallbackMessage(status: number): string {
  if (status >= 500) return `The server had a problem (${status}). Check that the backend is running.`
  if (status === 403) return 'You don’t have access to this.'
  if (status === 404) return 'Not found.'
  return `Request failed (${status}).`
}

/** A readable message for any error a page might catch. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Something went wrong.'
}
