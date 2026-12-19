import type { ReactNode } from 'react'
import { errorMessage } from '../api/client'
import { Icon, type IconName } from './Icon'

export function Spinner({ small = false }: { small?: boolean }) {
  return <span className={small ? 'spinner spinner-sm' : 'spinner'} aria-hidden="true" />
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <Spinner />
      <span>{label}</span>
    </div>
  )
}

type AlertKind = 'error' | 'info' | 'success' | 'warning'
const ALERT_ICONS: Record<AlertKind, IconName> = { error: 'alert', warning: 'alert', info: 'info', success: 'check' }

export function Alert({ kind = 'error', title, children }: { kind?: AlertKind; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon name={ALERT_ICONS[kind]} />
      <div className="alert-body">
        {title && <strong>{title}</strong>}
        {children}
      </div>
    </div>
  )
}

export function ErrorAlert({
  error,
  onRetry,
  title = 'Couldn’t load this',
}: {
  error: unknown
  onRetry?: () => void
  title?: string
}) {
  return (
    <Alert kind="error" title={title}>
      <p>{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </Alert>
  )
}

export function EmptyState({
  icon = 'info',
  title,
  children,
  action,
}: {
  icon?: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
