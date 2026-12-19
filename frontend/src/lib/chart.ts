// Small helpers for the dashboard chart. Floats are fine here: they only place pixels.
// Money totals themselves are always added up as BigInt tetri (see lib/money.ts).

/** Round axis numbers: (0, 1730) -> 0, 500, 1000, 1500, 2000. */
export function niceScale(min: number, max: number, targetTicks = 4): { min: number; max: number; ticks: number[] } {
  if (!(max > min)) {
    max = min + 1
  }
  const rough = (max - min) / targetTicks
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power
  const niceMin = Math.floor(min / step) * step
  const niceMax = Math.ceil(max / step) * step
  const ticks: number[] = []
  const count = Math.round((niceMax - niceMin) / step)
  for (let i = 0; i <= count; i++) ticks.push(Number((niceMin + i * step).toPrecision(12)))
  return { min: niceMin, max: niceMax, ticks }
}

/** Axis labels: in full below 10,000 (2,500), compact above (12.5K, 1.2M). One style per axis. */
export function formatTick(value: number, compact: boolean): string {
  const sign = value < 0 ? '−' : ''
  const abs = Math.abs(value)
  if (compact && abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000)}M`
  if (compact && abs >= 1_000) return `${sign}${trim(abs / 1_000)}K`
  return sign + abs.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

const trim = (n: number) => String(Number(n.toFixed(1)))

/**
 * An SVG path for one bar: square where it meets the baseline, 4px rounded at the data end.
 * end < base draws upwards (positive value), end > base downwards (negative value).
 */
export function barPath(x: number, width: number, base: number, end: number, radius = 4): string {
  const height = Math.abs(base - end)
  if (height === 0 || width <= 0) return ''
  const r = Math.min(radius, width / 2, height)
  const dir = end < base ? 1 : -1 // which way the rounded corners curve back
  return [
    `M${x},${base}`,
    `V${end + dir * r}`,
    `Q${x},${end} ${x + r},${end}`,
    `H${x + width - r}`,
    `Q${x + width},${end} ${x + width},${end + dir * r}`,
    `V${base}`,
    'Z',
  ].join('')
}

/**
 * Where a tooltip goes so it never covers the month it describes: beside the month,
 * on the side with more room. Too narrow for either side (a phone): centred, kept inside.
 */
export function tooltipLeft(bandLeft: number, bandWidth: number, chartWidth: number, tooltipWidth: number, gap = 8): number {
  const right = bandLeft + bandWidth + gap
  const left = bandLeft - gap - tooltipWidth
  const fitsRight = right + tooltipWidth <= chartWidth
  const fitsLeft = left >= 0
  const preferRight = bandLeft + bandWidth / 2 < chartWidth / 2
  if (fitsRight && (preferRight || !fitsLeft)) return right
  if (fitsLeft) return left
  const centred = bandLeft + bandWidth / 2 - tooltipWidth / 2
  return Math.min(Math.max(centred, 0), Math.max(0, chartWidth - tooltipWidth))
}
