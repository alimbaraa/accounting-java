import { describe, expect, it } from 'vitest'
import { MAX_TETRI, formatMoney, formatTetri, parseAmountInput, sumTetri, tetriToDecimalString, toTetri } from './money'

describe('toTetri', () => {
  it('reads API strings and whole numbers exactly', () => {
    expect(toTetri('150.50')).toBe(15050n)
    expect(toTetri('0.10')).toBe(10n)
    expect(toTetri(0)).toBe(0n)
    expect(toTetri(12)).toBe(1200n)
    expect(toTetri('-3.1')).toBe(-310n)
  })

  it('adds up without float errors: 0.1 + 0.2 is exactly 0.30', () => {
    expect(0.1 + 0.2).not.toBe(0.3) // the bug this avoids
    expect(sumTetri([toTetri('0.1'), toTetri('0.2')])).toBe(toTetri('0.30'))
  })

  it('keeps the largest amount the database allows exact', () => {
    expect(toTetri('9999999999999.99')).toBe(999999999999999n)
  })

  it('rounds half away from zero past two decimals', () => {
    expect(toTetri('1.005')).toBe(101n)
    expect(toTetri('1.004')).toBe(100n)
    expect(toTetri('-1.005')).toBe(-101n)
  })

  it('reads exponent notation', () => {
    expect(toTetri('1.5E+3')).toBe(150000n)
    expect(toTetri(1e-7)).toBe(0n)
  })

  it('refuses things that are not numbers', () => {
    expect(() => toTetri('abc')).toThrow()
    expect(() => toTetri('')).toThrow()
    expect(() => toTetri(Number.NaN)).toThrow()
  })
})

describe('formatTetri', () => {
  it('groups thousands and always shows two decimals', () => {
    expect(formatTetri(123456789n)).toBe('1,234,567.89')
    expect(formatTetri(5n)).toBe('0.05')
    expect(formatTetri(0n)).toBe('0.00')
  })

  it('uses a real minus sign for negative amounts', () => {
    expect(formatTetri(-150050n)).toBe('−1,500.50')
  })

  it('formats values straight from the API', () => {
    expect(formatMoney('1053.5')).toBe('1,053.50')
    expect(formatMoney(0)).toBe('0.00')
  })
})

describe('tetriToDecimalString', () => {
  it('writes plain decimals for the API and CSV files', () => {
    expect(tetriToDecimalString(123456n)).toBe('1234.56')
    expect(tetriToDecimalString(-5n)).toBe('-0.05')
    expect(tetriToDecimalString(0n)).toBe('0.00')
  })
})

describe('parseAmountInput', () => {
  it.each([
    ['150', 15000n],
    ['150.5', 15050n],
    ['150,50', 15050n],
    ['1,500', 150000n],
    ['1,500.25', 150025n],
    ['1 500,25', 150025n],
    ['1.500,25', 150025n],
    ['.5', 50n],
    ['', 0n],
    ['   ', 0n],
  ])('reads %j', (input, expected) => {
    expect(parseAmountInput(input)).toBe(expected)
  })

  it.each(['-5', '1.234', 'abc', '1e5', '12a', '1..2'])('refuses %j', (input) => {
    expect(parseAmountInput(input)).toBeNull()
  })

  it('refuses more than NUMERIC(15,2) can hold', () => {
    expect(parseAmountInput('9999999999999.99')).toBe(MAX_TETRI)
    expect(parseAmountInput('10000000000000')).toBeNull()
  })
})
