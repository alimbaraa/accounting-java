import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error' | 'info'

export type ToastValue = { show: (message: string, kind?: ToastKind) => void }

export const ToastContext = createContext<ToastValue | null>(null)

/** Short confirmation messages in the corner: "Entry #12 posted". */
export function useToast(): ToastValue {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside <ToastProvider>')
  return value
}
