import type { Translate } from './core'

// Month names come from the locale files, not Intl: Russian needs its own grammatical cases

export const monthIndex = (yearMonth: string) => Number(yearMonth.slice(5, 7))

/** 'YYYY-MM' → 'May 2026' (the order is the language's: `dates.monthYear`) */
export function monthTitle(t: Translate, ym: string): string {
  return t('dates.monthYear', { month: t(`dates.month.${monthIndex(ym)}`), year: ym.slice(0, 4) })
}

/** 'YYYY-MM' → 'in May' */
export function inMonth(t: Translate, ym: string): string {
  return t(`dates.inMonth.${monthIndex(ym)}`)
}

/** The month after a preposition, each with its own case in Russian: 'by May 2026', 'from May 2026', 'until May 2026', 'in May 2026' */
const MONTH_PHRASES = { byMonth: 'dates.byMonth', fromMonth: 'dates.fromMonth', untilMonth: 'dates.untilMonth', inMonthYear: 'dates.inMonthYear' } as const

/** 'YYYY-MM' → 'by May 2026' and the like; text that is no month ('—') goes as it is */
export function monthPhrase(t: Translate, phrase: keyof typeof MONTH_PHRASES, ym: string): string {
  if (!/^\d{4}-\d{2}/.test(ym)) return ym
  const n = monthIndex(ym)
  return t(MONTH_PHRASES[phrase], { monthTo: t(`dates.monthTo.${n}`), monthOf: t(`dates.monthOf.${n}`), inMonth: t(`dates.inMonth.${n}`), year: ym.slice(0, 4) })
}

/** 'YYYY-MM-DD' → 'November 1' */
export function dayOfMonth(t: Translate, date: string): string {
  return t('dates.dayOfMonth', { day: Number(date.slice(8, 10)), month: t(`dates.monthOf.${monthIndex(date)}`) })
}

/** 1..12 → 'Jan'..'Dec' */
export function monthShort(t: Translate, month: number): string {
  return t(`dates.monthShort.${month}`)
}
