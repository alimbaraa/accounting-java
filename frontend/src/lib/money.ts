// Money is handled as a whole number of tetri (1 lari = 100 tetri) in a BigInt.
// That's exact, like BigDecimal on the backend: 0.1 + 0.2 is never 0.30000000000000004.
// Floats are only used to draw charts, never to add up money.

/** A money value as the API sends it: "150.50" (see lib/json.ts), or a whole number like 0. */
export type MoneyValue = string | number

/** The largest amount the backend accepts: 13 digits before the point, 2 after (NUMERIC(15,2)). */
export const MAX_TETRI = 10n ** 15n - 1n

const DECIMAL = /^([+-])?(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/
const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g

/** "150.50" -> 15050n, 0 -> 0n, "-3.1" -> -310n. Rounds half away from zero past 2 decimals. */
export function toTetri(value: MoneyValue): bigint {
  let text: string
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Not a money value: ${value}`)
    if (Number.isInteger(value)) return BigInt(value) * 100n
    text = String(value)
  } else {
    text = value.trim()
  }

  const match = DECIMAL.exec(text)
  if (!match || (!match[2] && !match[3])) throw new Error(`Not a money value: ${value}`)
  const [, sign, whole = '', fraction = '', exponent = '0'] = match

  // The number is digits × 10^-(fraction length - exponent); tetri moves the point 2 places.
  const digits = BigInt(whole + fraction || '0')
  const shift = 2 - fraction.length + Number(exponent)
  let tetri: bigint
  if (shift >= 0) {
    tetri = digits * 10n ** BigInt(shift)
  } else {
    const divisor = 10n ** BigInt(-shift)
    tetri = digits / divisor
    if ((digits % divisor) * 2n >= divisor) tetri += 1n
  }
  return sign === '-' ? -tetri : tetri
}

export function sumTetri(values: Iterable<bigint>): bigint {
  let total = 0n
  for (const value of values) total += value
  return total
}

/** 123456n -> "1,234.56". Negative amounts get a real minus sign: "−1,234.56". */
export function formatTetri(tetri: bigint): string {
  const negative = tetri < 0n
  const abs = negative ? -tetri : tetri
  const whole = (abs / 100n).toString().replace(THOUSANDS, ',')
  const cents = (abs % 100n).toString().padStart(2, '0')
  return `${negative ? '−' : ''}${whole}.${cents}`
}

export function formatMoney(value: MoneyValue): string {
  return formatTetri(toTetri(value))
}

/** For the API and CSV files: 123456n -> "1234.56", -5n -> "-0.05". No grouping. */
export function tetriToDecimalString(tetri: bigint): string {
  const negative = tetri < 0n
  const abs = negative ? -tetri : tetri
  return `${negative ? '-' : ''}${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`
}

/**
 * Reads what a person typed into an amount field. Returns null if it isn't a valid amount.
 * Accepts "150", "150.5", "150,50" (Georgian decimal comma), "1,500.25", "1 500,25", "1.500,25".
 * Empty input is 0n. Negative amounts and more than 2 decimals are refused, like on the backend.
 */
export function parseAmountInput(input: string): bigint | null {
  let text = input.replace(/[\s\u00a0\u202f'’]/g, '')
  if (text === '') return 0n

  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma !== -1 && lastDot !== -1) {
    // Both used: the one that comes last is the decimal separator.
    text = lastComma > lastDot ? text.replace(/\./g, '').replace(',', '.') : text.replace(/,/g, '')
  } else if (/^\d{1,3}(,\d{3})+$/.test(text)) {
    text = text.replace(/,/g, '') // "1,500" = one thousand five hundred
  } else if (lastComma !== -1) {
    text = text.replace(',', '.') // "150,50" = 150.50
  }

  if (text.startsWith('.')) text = `0${text}`
  if (!/^\d+(\.\d{0,2})?$/.test(text)) return null
  const tetri = toTetri(text)
  return tetri > MAX_TETRI ? null : tetri
}
