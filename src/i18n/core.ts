import i18next, { type i18n } from 'i18next'
import type { ProblemParam } from '../domain/types'
import { dayOfMonth, inMonth, monthPhrase, monthTitle } from './dates'
import { FALLBACK_LANGUAGE, loadMessages, type Language } from './languages'

export type Translate = (key: string, params?: Record<string, unknown>) => string

// keys are plain strings (no typed resources), so i18next 27's strict variable checks only made the params of `t` required
declare module 'i18next' {
  interface CustomTypeOptions {
    strictInterpolationChecks: false
  }
}

/**
 * Thousands always grouped, four-digit amounts too: Spanish groups only from five digits by default ("1234" beside
 * "12.345"), which money columns and the input mask (always grouped) should not mix. Older engines read it as `true`.
 */
export const GROUPING: Intl.NumberFormatOptions['useGrouping'] = 'always'

/** A number in the language's format: at most `digits` decimals (exactly `digits` with `fixed`), typographic minus, no negative zero. */
export function formatNumber(value: number, lng: string, digits: number, { fixed = false }: { fixed?: boolean } = {}): string {
  const rounded = Number(value.toFixed(digits))
  return (rounded === 0 ? 0 : rounded)
    .toLocaleString(lng, { minimumFractionDigits: fixed ? digits : 0, maximumFractionDigits: digits, useGrouping: GROUPING }).replace('-', '−')
}

/**
 * An amount as every screen and message shows it: whole, no cents. One that rounds to zero without being zero reads '<1'
 * ('>−1' below zero), never '0'. `format` writes a whole number of zero or more, with its currency sign where it has one.
 */
export function formatAmount(value: number, lng: string, format = (whole: number) => formatNumber(whole, lng, 0)): string {
  const whole = Math.round(Math.abs(value))
  if (whole === 0 && Math.abs(value) >= 0.005) return `${value < 0 ? '>−' : '<'}${format(1)}`
  return `${value < 0 && whole > 0 ? '−' : ''}${format(whole)}`
}

/** A month-close problem: `monthClose.problem.<code>` with its fields listed (or, for a loan payment, the loan's name); `mask` stands for its amounts (privacy). */
export function problemText(t: Translate, { code, fields, name, flow, lines, total }: ProblemParam['problem'], mask?: string): string {
  return t(`monthClose.problem.${code}`, {
    fields: (fields ?? []).map(f => t(`monthClose.field.${f}`)).join(', '), name: name ?? '',
    flow: flow ? t(`monthClose.field.${flow}`) : '', lines: mask ?? lines ?? 0, total: mask ?? total ?? 0,
  })
}

/** Problems of a month as one line: the account (and its member) before each problem, `; ` between them. */
function problemList(t: Translate, problems: readonly ProblemParam[]): string {
  return problems.map(({ name, member, problem }) => {
    const text = problemText(t, problem)
    if (!name) return text
    return member ? t('monthClose.problemAccountMember', { name, member, problem: text }) : t('monthClose.problemAccount', { name, problem: text })
  }).join('; ')
}

/**
 * An i18next instance for `lang` with English as the fallback; shared by the browser and the server.
 * Interpolation formatters: `{{v, decimal}}`, `{{v, amount}}` (the exact sums of a problem to fix, up to two decimals: rounded ones could read as equal), `{{ym, month}}`, `{{ym, inMonth}}`, `{{ym, byMonth}}` / `fromMonth` / `untilMonth` / `inMonthYear` (the month with its year after a preposition), `{{date, day}}`, `{{list, problems}}`.
 */
export async function createI18n(lang: Language): Promise<i18n> {
  // copies: i18next keeps the objects it is given and merges added messages into them (the client's locale chunks), and the
  // imported locale modules are shared by every instance
  const resources: Record<string, { translation: Record<string, unknown> }> = {
    [FALLBACK_LANGUAGE]: { translation: structuredClone(await loadMessages(FALLBACK_LANGUAGE)) },
  }
  if (lang !== FALLBACK_LANGUAGE) resources[lang] = { translation: structuredClone(await loadMessages(lang)) }

  const instance = i18next.createInstance()
  await instance.init({
    lng: lang,
    fallbackLng: FALLBACK_LANGUAGE,
    resources,
    interpolation: { escapeValue: false }, // React escapes; Telegram text is plain
    nsSeparator: false,
    returnNull: false,
  })

  const fixedT = (lng: string | undefined): Translate => (key, params) => instance.t(key, { ...params, lng: lng ?? lang })
  const formatter = instance.services.formatter
  formatter?.add('decimal', (value: number, lng) => formatNumber(value, lng ?? lang, 1))
  // a string is a mask (privacy) and goes as it is
  formatter?.add('amount', (value: number | string, lng) => (typeof value === 'string' ? value : formatNumber(value, lng ?? lang, 2)))
  // text that is no month ('—' for none) goes as it is
  formatter?.add('month', (value: string, lng) => (/^\d{4}-\d{2}/.test(value) ? monthTitle(fixedT(lng), value) : value))
  for (const phrase of ['byMonth', 'fromMonth', 'untilMonth', 'inMonthYear'] as const) formatter?.add(phrase, (value: string, lng) => monthPhrase(fixedT(lng), phrase, value))
  formatter?.add('inMonth', (value: string, lng) => inMonth(fixedT(lng), value))
  formatter?.add('day', (value: string, lng) => dayOfMonth(fixedT(lng), value))
  formatter?.add('problems', (value: readonly ProblemParam[], lng) => problemList(fixedT(lng), value))
  return instance
}
