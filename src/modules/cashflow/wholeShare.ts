/** A share in whole percent that says 0 and 100 only when it is so */
export const wholeShare = (pct: number) => (pct <= 0 ? 0 : pct >= 100 ? 100 : Math.min(99, Math.max(1, Math.round(pct))))
