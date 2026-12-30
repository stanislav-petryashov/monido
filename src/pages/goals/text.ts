// The Goals page's words for the plan's figures: a goal's status line, its contributions, its distance from the deadline.
import type { Translate } from '../../i18n/core'
import { monthOf, monthsBetween } from '../../domain/dates'
import { missesDeadline, type ShareStage } from '../../domain/goals'
import { fmtNum, fmtSpan } from '../../lib/formatters'
import type { GoalLine } from './view'

/** The goal's deadline month, 'YYYY-MM' */
export const deadlineOf = (l: GoalLine): string => monthOf(l.item.target_date)

/** How far from the deadline a month is, in words; a month never reached is late, with nothing to measure */
export function distance(t: Translate, l: GoalLine, month: string | null): { text: string | undefined; late: boolean } {
  if (month === null) return { text: undefined, late: true }
  const n = monthsBetween(deadlineOf(l), month)
  if (n === 0) return { text: t('goalsPage.when.onTime'), late: false }
  return n < 0 ? { text: t('goalsPage.when.earlyBy', { span: fmtSpan(-n) }), late: false } : { text: t('goalsPage.when.lateBy', { span: fmtSpan(n) }), late: true }
}

/** What a goal gets a month and from when: "76 000 ₽ a month", or up to three stages, nothing at the start left out */
export function stagesText(t: Translate, stages: ShareStage[], fmt: (v: number) => string): string {
  const [first, ...later] = stages.slice(0, 3)
  if (!later.length) return first.perMonthBase > 0 ? t('goalsPage.stage.only', { amount: fmt(first.perMonthBase) }) : t('goalsPage.kpi.getsNone')
  return [
    ...(first.perMonthBase > 0 ? [t('goalsPage.stage.first', { amount: fmt(first.perMonthBase) })] : []),
    ...later.map(s => t('goalsPage.stage.later', { month: s.month, amount: fmt(s.perMonthBase) })),
  ].join(', ')
}

/** The goal's status as the list says it: in time or not, and the month it is reached; the reason is on the goal itself */
export function statusLine(t: Translate, l: GoalLine): { text: string; late: boolean } {
  const a = l.alloc
  if (!a) return { text: t('goalsPage.status.noRate', { currency: l.item.currency }), late: false }
  if (a.status === 'done') return { text: t('goalsPage.status.done'), late: false }
  if (a.status === null) return { text: t('goalsPage.status.unknown'), late: false }
  if (a.projectedDate === null) return { text: t('goalsPage.status.never'), late: true }
  return { text: t(missesDeadline(a) ? 'goalsPage.status.misses' : 'goalsPage.status.makes', { month: a.projectedDate }), late: missesDeadline(a) }
}

/** A yearly return as the page writes it: 8, 7.5 (no needless decimal) */
export const returnPct = (fraction: number): string => fmtNum(Math.round(fraction * 1000) / 10, Number.isInteger(Math.round(fraction * 1000) / 10) ? 0 : 1)
