import type { ReactNode } from 'react'

/** The centered card used by the login and register pages. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            ₾
          </span>
          Accounting
        </div>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
      </div>
      <p className="auth-footer">
        Double-entry bookkeeping · Georgian chart of accounts · <span lang="ka">ქართული ანგარიშთა გეგმა</span>
      </p>
    </main>
  )
}
