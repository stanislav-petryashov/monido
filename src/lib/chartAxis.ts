/** An axis from zero in about four round steps: 31.9M → 0…40M by 10M */
export function niceAxis(values: readonly number[]): { min: number; max: number; step: number } {
  const top = Math.max(0, ...values), low = Math.min(0, ...values)
  const raw = (top - low || 4) / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = pow * [1, 2, 2.5, 5, 10].find(k => k * pow >= raw * 0.999)!
  return { min: Math.floor(low / step) * step, max: Math.max(step, Math.ceil(top / step) * step), step }
}

/** The labels' centres, in the given order, moved apart so none covers another and all stay within the height */
export function spread(centres: readonly number[], gap: number, height: number): number[] {
  const order = centres.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i)
  order.forEach((o, n) => { if (n) o.y = Math.max(o.y, order[n - 1].y + gap) })
  for (let n = order.length - 1, limit = height; n >= 0; n--, limit = order[n + 1].y - gap) order[n].y = Math.min(order[n].y, limit)
  return order.sort((a, b) => a.i - b.i).map(o => o.y)
}
