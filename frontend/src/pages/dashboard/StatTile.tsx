import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatTetri, toTetri, type MoneyValue } from '../../lib/money'

type Props = {
  label: string
  value: MoneyValue | undefined
  detail?: ReactNode
  /** Where the tile leads: the report the number comes from. */
  to: string
  /** Color the value as a gain or a loss (with a word, never color alone). */
  signed?: boolean
}

/** One key figure. Big numbers use proportional digits; only table columns use tabular ones. */
export function StatTile({ label, value, detail, to, signed = false }: Props) {
  const tetri = value === undefined ? null : toTetri(value)
  const tone = !signed || tetri === null ? '' : tetri < 0n ? ' loss' : tetri > 0n ? ' profit' : ''
  const text = tetri === null ? '' : formatTetri(tetri)
  // Millions get a smaller size, so the number still fits a narrow tile on one line.
  const size = text.length > 12 ? ' long' : ''
  return (
    <Link to={to} className="stat-tile">
      <span className="stat-label">{label}</span>
      <span className={`stat-value${tone}${size}`}>
        {tetri === null ? <span className="skeleton" /> : <>₾&nbsp;{text}</>}
      </span>
      {signed && tetri !== null && tetri !== 0n && (
        <span className={`stat-flag${tone}`}>{tetri < 0n ? '▼ Loss' : '▲ Profit'}</span>
      )}
      {detail && <span className="stat-detail">{detail}</span>}
    </Link>
  )
}
