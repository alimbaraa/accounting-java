import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'

describe('toCsv', () => {
  it('quotes cells with commas, quotes and line breaks', () => {
    expect(toCsv([['a,b', 'say "hi"', 'two\nlines', 'plain']])).toBe('"a,b","say ""hi""","two\nlines",plain')
  })

  it('writes money (bigint tetri) as plain decimals and leaves blanks empty', () => {
    expect(toCsv([[15050n, -5n, null, undefined, 3]])).toBe('150.50,-0.05,,,3')
  })

  it('defuses text that Excel would run as a formula', () => {
    expect(toCsv([['=SUM(A1:A9)', '+1', '-1', '@cmd', 'safe']])).toBe("'=SUM(A1:A9),'+1,'-1,'@cmd,safe")
  })

  it('ends rows with CRLF, as the CSV standard says', () => {
    expect(toCsv([['a'], ['b']])).toBe('a\r\nb')
  })
})
