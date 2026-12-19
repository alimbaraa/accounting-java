import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'

type Result<T> = { key: string; data?: T; error?: Error }

export type ApiState<T> = {
  data: T | undefined
  error: Error | undefined
  /** true while a request is running. Old data stays visible meanwhile (no flash). */
  loading: boolean
  reload: () => void
}

/**
 * Loads a GET endpoint and re-loads when the path changes: useApi<Account[]>('/accounts').
 * Pass null to load nothing yet (for example before an account is chosen).
 */
export function useApi<T>(path: string | null): ApiState<T> {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const key = path === null ? null : `${version}:${path}`

  useEffect(() => {
    if (path === null) return
    const requestKey = `${version}:${path}`
    const controller = new AbortController()
    api<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return // the page moved on; ignore
        setResult((previous) => ({
          key: requestKey,
          data: previous?.data,
          error: error instanceof Error ? error : new Error(String(error)),
        }))
      },
    )
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const loading = key !== null && result?.key !== key
  return {
    data: result?.data,
    error: loading ? undefined : result?.error,
    loading,
    reload,
  }
}
