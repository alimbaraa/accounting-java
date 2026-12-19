import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Report settings live in the URL (?asOf=2026-06-30&level=2), so a refresh keeps them
 * and a report can be bookmarked. update({ level: null }) removes a setting.
 */
export function useReportParams(): [URLSearchParams, (changes: Record<string, string | null>) => void] {
  const [params, setParams] = useSearchParams()
  const update = useCallback(
    (changes: Record<string, string | null>) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  return [params, update]
}
