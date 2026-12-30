/** What the plain SVG charts share of their frame, in viewBox units */

/** A phone's left edge: no gridline labels there */
export const COMPACT_LEFT = 8
/** About the width of a character of the 11px gridline labels, and the gap between a label and its line */
const LABEL_CHAR = 7
const LABEL_GAP = 12
export const RIGHT = 16
/** A window this long labels every month at the foot; a longer one, the years */
export const MONTHLY_AXIS = 13

/** The left lane that fits the longest of `labels` and the gap to its line */
export const labelLane = (labels: string[]) => Math.ceil(Math.max(...labels.map(l => l.length)) * LABEL_CHAR) + LABEL_GAP

/**
 * Compact gridline labels with the decimals they need to stay apart: a compact amount is in thousands, millions…, so a
 * step of 5 000 on a scale of millions needs three ('$1.135M', '$1.14M'); never fewer than two, and raised while two
 * labels still read alike (zh-CN counts in 万 and 亿, not thousands).
 */
export function distinctTickLabels(ticks: number[], fmtCompact: (v: number, digits?: number) => string): string[] {
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 0
  const top = Math.max(...ticks.map(Math.abs))
  const unit = 1000 ** Math.floor(Math.log10(top || 1) / 3)
  for (let digits = step && top ? Math.max(2, Math.ceil(Math.log10(unit / step))) : 2; ; digits += 1) {
    const labels = ticks.map(tick => fmtCompact(tick, digits))
    if (new Set(labels).size === labels.length || digits >= 6) return labels
  }
}
