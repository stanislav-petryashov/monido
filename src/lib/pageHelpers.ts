import { monthOf } from '../domain/dates'
import type { SpendingCategory } from '../domain/types'
import type { Translate } from '../i18n/core'
import { fmtMonth } from './formatters'
import { PRIVACY_MASK } from './privacy'

/** «, May 2026» after the headline label; a month or a date; no period — an empty string. */
export const periodSuffix = (ym: string | null | undefined) => (ym ? `, ${fmtMonth(monthOf(ym))}` : '')

/** «+$1,200» for growth; a drop or zero as is; the privacy mask without a sign, so it does not tell the direction. */
export const signed = (usd: number, fmt: (v: number) => string) => {
  const text = fmt(usd)
  return usd > 0 && text !== PRIVACY_MASK ? `+${text}` : text
}

/** A category's name on screen: the reserved one for loan payments has no name of its own, its stored name is a key */
export const categoryTitle = (t: Translate, c: Pick<SpendingCategory, 'kind' | 'name'>) => (c.kind === 'loan_payment' ? t('modules.cashflow.spending.loanPayments') : c.name)
