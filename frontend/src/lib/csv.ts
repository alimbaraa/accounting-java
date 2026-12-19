import { tetriToDecimalString } from './money'

/** A CSV cell. A bigint is money in tetri and is written as a plain decimal: 15050n -> 150.50 */
export type CsvCell = string | number | bigint | null | undefined

export function toCsv(rows: readonly (readonly CsvCell[])[]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
}

function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'bigint') return tetriToDecimalString(value)
  if (typeof value === 'number') return String(value)
  // CSV injection: Excel runs a cell that starts with = + - @ as a formula.
  // Descriptions are typed by users, so text cells like that get a leading apostrophe.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function downloadCsv(filename: string, rows: readonly (readonly CsvCell[])[]): void {
  // The BOM (\uFEFF) tells Excel the file is UTF-8, so Georgian names show correctly.
  const blob = new Blob(['\uFEFF' + toCsv(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
