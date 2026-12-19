import { Link } from 'react-router'
import type { ReportSection } from '../../api/types'
import { Amount } from '../../components/Amount'
import { useLanguage } from '../../i18n/language-context'
import { depthById } from '../../lib/tree'

type Props = {
  sections: ReportSection[]
  /** 1 = section totals only, 2 = one level below them, null = every account. */
  level: number | null
  /** Where clicking an account goes (its general ledger for the same period). */
  linkFor: (accountId: number) => string
}

/** The sections of an income statement or balance sheet, as <tbody> groups of one table. */
export function SectionRows({ sections, level, linkFor }: Props) {
  const { name } = useLanguage()
  return (
    <>
      {sections.map((section) => {
        // Depth inside the section: the section's own account is 0, its children 1, ...
        const depths = depthById([
          { id: section.accountId, parentId: null },
          ...section.lines.map((line) => ({ id: line.accountId, parentId: line.parentId })),
        ])
        const lines = section.lines.filter((line) => level === null || (depths.get(line.accountId) ?? 1) < level)
        return (
          <tbody key={section.accountId} className="section">
            <tr className="section-row">
              <th scope="rowgroup">
                <Link to={linkFor(section.accountId)} className="account-link">
                  <span className="code">{section.code}</span> {name(section.nameEn, section.nameKa)}
                </Link>
              </th>
              <td className="num">
                <Amount value={section.total} />
              </td>
            </tr>
            {lines.map((line) => (
              <tr key={line.accountId} className={line.leaf ? undefined : 'parent-row'}>
                <td>
                  <Link
                    to={linkFor(line.accountId)}
                    className="account-link"
                    style={{ paddingLeft: ((depths.get(line.accountId) ?? 1) - 1) * 18 + 18 }}
                  >
                    <span className="code">{line.code}</span> {name(line.nameEn, line.nameKa)}
                  </Link>
                </td>
                <td className="num">
                  <Amount value={line.amount} />
                </td>
              </tr>
            ))}
          </tbody>
        )
      })}
    </>
  )
}
