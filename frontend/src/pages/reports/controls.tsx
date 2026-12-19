// Building blocks shared by the report pages: date fields with quick presets,
// a "levels" switch, the print/CSV buttons, and a header that only shows on paper.
import type { ReactNode } from 'react'
import { useAuth } from '../../auth/auth-context'
import { Icon } from '../../components/Icon'

export type Preset = { label: string; values: Record<string, string | null> }

export function Presets({
  presets,
  isActive,
  onPick,
}: {
  presets: Preset[]
  isActive: (preset: Preset) => boolean
  onPick: (preset: Preset) => void
}) {
  return (
    <div className="chips" role="group" aria-label="Quick dates">
      {presets.map((preset) => (
        <button key={preset.label} type="button" className="chip" aria-pressed={isActive(preset)} onClick={() => onPick(preset)}>
          {preset.label}
        </button>
      ))}
    </div>
  )
}

export function DateField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <label className="inline-field">
      {label}
      <input
        type="date"
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

/** How deep the account tree goes: 1 = top-level groups only, null = everything. */
export function LevelControl({ value, onChange }: { value: number | null; onChange: (level: number | null) => void }) {
  const options: { label: string; level: number | null }[] = [
    { label: '1', level: 1 },
    { label: '2', level: 2 },
    { label: '3', level: 3 },
    { label: 'All', level: null },
  ]
  return (
    <div className="inline-field">
      Levels
      <div className="segmented" role="group" aria-label="Account levels to show">
        {options.map((option) => (
          <button key={option.label} type="button" aria-pressed={value === option.level} onClick={() => onChange(option.level)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  )
}

export function ReportActions({ onCsv, disabled }: { onCsv: () => void; disabled: boolean }) {
  return (
    <div className="report-actions">
      <button type="button" className="btn btn-sm" onClick={onCsv} disabled={disabled}>
        <Icon name="download" /> CSV
      </button>
      <button type="button" className="btn btn-sm" onClick={() => window.print()} disabled={disabled}>
        <Icon name="printer" /> Print
      </button>
    </div>
  )
}

export function ReportToolbar({ children }: { children: ReactNode }) {
  return <div className="report-toolbar no-print">{children}</div>
}

/** Only on paper (and in "Save as PDF"): which report, which period, whose books. */
export function PrintHeader({ title, period }: { title: string; period: string }) {
  const { session } = useAuth()
  return (
    <div className="print-header">
      <h1>{title}</h1>
      <p>
        {period} · {session?.email}
      </p>
    </div>
  )
}
