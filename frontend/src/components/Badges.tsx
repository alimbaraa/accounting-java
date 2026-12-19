import type { AccountType } from '../api/types'
import { TYPE_LABELS } from '../lib/accounts'
import { Icon } from './Icon'

export function TypeBadge({ type }: { type: AccountType }) {
  return <span className={`badge badge-${type.toLowerCase()}`}>{TYPE_LABELS[type]}</span>
}

/** A status with an icon AND a word, so it never relies on color alone. */
export function BalanceStatus({
  balanced,
  okLabel = 'Balanced',
  badLabel = 'Not balanced',
}: {
  balanced: boolean
  okLabel?: string
  badLabel?: string
}) {
  return (
    <span className={balanced ? 'status status-good' : 'status status-critical'}>
      <Icon name={balanced ? 'check' : 'alert'} size={14} />
      {balanced ? okLabel : badLabel}
    </span>
  )
}
