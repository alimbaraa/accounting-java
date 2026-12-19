import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from './Icon'

type Props = {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  back?: { to: string; label: string }
}

export function PageHeader({ title, subtitle, actions, back }: Props) {
  return (
    <div className="page-header">
      <div className="page-heading">
        {back && (
          <Link to={back.to} className="back-link no-print">
            <Icon name="arrow-left" size={14} /> {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions no-print">{actions}</div>}
    </div>
  )
}
