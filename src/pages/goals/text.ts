// The Goals page's words for the plan's figures: a goal's status line, its spans and months.
import type { Translate } from '../../i18n/core'
import { monthOf, monthsBetween } from '../../domain/dates'
import { missesDeadline } from '../../domain/goals'
import { fmtNum, fmtSpan } from '../../lib/formatters'
import type { GoalLine } from './view'

/** An assessment's tone: on time (success), late or short (warning), unknown (muted) */
export type Tone = 'gl-ok' | 'gl-late' | 'gl-mut'

/** The goal's deadline month, 'YYYY-MM' */
export const deadlineOf = (l: GoalLine): string => monthOf(l.item.target_date)

/** How much later than the deadline a month is, as years and months */
export const lateBy = (l: GoalLine, month: string): string => fmtSpan(Math.max(0, monthsBetween(deadlineOf(l), month)))

/** The goal's status as the list says it: on time or not; the month and the reason are on the goal itself */
export function statusLine(t: Translate, l: GoalLine): { text: string; tone: Tone } {
  const a = l.alloc
  if (!a) return { text: t('goalsPage.status.noRate', { currency: l.item.currency }), tone: 'gl-mut' }
  if (a.status === 'done') return { text: t('goalsPage.status.done'), tone: 'gl-ok' }
  if (a.status === null) return { text: t('goalsPage.status.unknown'), tone: 'gl-mut' }
  return missesDeadline(a) ? { text: t('goalsPage.status.misses'), tone: 'gl-late' } : { text: t('goalsPage.status.makes'), tone: 'gl-ok' }
}

/** A yearly return as the page writes it: 8, 7.5 (no needless decimal) */
export const returnPct = (fraction: number): string => fmtNum(Math.round(fraction * 1000) / 10, Number.isInteger(Math.round(fraction * 1000) / 10) ? 0 : 1)
