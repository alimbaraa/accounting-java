import type { ReportSection } from '../../api/types'
import type { CsvCell } from '../../lib/csv'
import { toTetri } from '../../lib/money'

/** CSV rows for income statement / balance sheet sections: one row per account. */
export function sectionsToCsv(heading: string, sections: readonly ReportSection[]): CsvCell[][] {
  const rows: CsvCell[][] = []
  for (const section of sections) {
    rows.push([heading, section.code, section.nameEn, section.nameKa, toTetri(section.total)])
    for (const line of section.lines) rows.push([heading, line.code, line.nameEn, line.nameKa, toTetri(line.amount)])
  }
  return rows
}
