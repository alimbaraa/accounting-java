import { describe, expect, it } from 'vitest'
import { barPath, formatTick, niceScale, tooltipLeft } from './chart'

describe('niceScale', () => {
  it('picks round steps for the axis', () => {
    expect(niceScale(0, 1730).ticks).toEqual([0, 500, 1000, 1500, 2000])
    expect(niceScale(0, 5000).ticks).toEqual([0, 2000, 4000, 6000])
  })

  it('reaches below zero when a value is negative', () => {
    expect(niceScale(-300, 1000).ticks).toEqual([-500, 0, 500, 1000])
  })

  it('still draws an axis when everything is zero', () => {
    expect(niceScale(0, 0).ticks).toEqual([0, 0.25, 0.5, 0.75, 1])
  })
})

describe('formatTick', () => {
  it('writes small numbers in full and big ones compactly', () => {
    expect(formatTick(2500, false)).toBe('2,500')
    expect(formatTick(12500, true)).toBe('12.5K')
    expect(formatTick(1_200_000, true)).toBe('1.2M')
    expect(formatTick(-500, false)).toBe('−500')
  })
})

describe('barPath', () => {
  it('rounds the top corners and keeps the base square', () => {
    expect(barPath(10, 20, 100, 40)).toBe('M10,100V44Q10,40 14,40H26Q30,40 30,44V100Z')
  })

  it('draws nothing for a zero value', () => {
    expect(barPath(10, 20, 100, 100)).toBe('')
  })
})

describe('tooltipLeft', () => {
  it('goes right of a month in the left half', () => {
    expect(tooltipLeft(56, 50, 700, 190)).toBe(114)
  })

  it('goes left of a month in the right half, so the bars stay visible', () => {
    expect(tooltipLeft(556, 50, 700, 190)).toBe(358)
  })

  it('stays inside a chart too narrow for either side', () => {
    expect(tooltipLeft(150, 23, 300, 190)).toBe(66.5)
    expect(tooltipLeft(5, 23, 200, 190)).toBe(0)
  })
})
