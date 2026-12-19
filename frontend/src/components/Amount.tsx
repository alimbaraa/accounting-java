import { formatTetri, toTetri, type MoneyValue } from '../lib/money'

type Props = {
  value: MoneyValue | bigint
  /** Show nothing for 0, like an empty debit or credit column. */
  blankZero?: boolean
  className?: string
}

/** A money amount: "1,234.56", with tabular digits so columns line up. */
export function Amount({ value, blankZero = false, className }: Props) {
  const tetri = typeof value === 'bigint' ? value : toTetri(value)
  if (blankZero && tetri === 0n) return null
  return <span className={className ? `amount ${className}` : 'amount'}>{formatTetri(tetri)}</span>
}
