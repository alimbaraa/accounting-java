import { describe, expect, it } from 'vitest'
import { parseJsonExact } from './json'

describe('parseJsonExact', () => {
  it('turns decimal numbers into strings, so no float is ever created', () => {
    expect(parseJsonExact('{"total":150.50,"debit":0.10}')).toEqual({ total: '150.50', debit: '0.10' })
  })

  it('keeps whole numbers as numbers (ids, and money sent as 0)', () => {
    expect(parseJsonExact('{"id":42,"credit":0,"ok":true,"none":null}')).toEqual({
      id: 42,
      credit: 0,
      ok: true,
      none: null,
    })
  })

  it('leaves digits inside strings alone, even next to escaped quotes', () => {
    expect(parseJsonExact('{"description":"Invoice 12.50 \\"paid\\" 3.5","n":-2.5}')).toEqual({
      description: 'Invoice 12.50 "paid" 3.5',
      n: '-2.5',
    })
  })

  it('handles arrays and exponents', () => {
    expect(parseJsonExact('[1.5e2, 2, "x"]')).toEqual(['1.5e2', 2, 'x'])
  })
})
