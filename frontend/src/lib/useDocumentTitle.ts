import { useEffect } from 'react'

/** Sets the browser tab title: "Journal · Accounting". */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · Accounting` : 'Accounting'
  }, [title])
}
