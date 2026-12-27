// The goals rows the page writes, and the goal form's text as a row: shared by the editor, the new-goal dialog and the menu.
import type { GoalRow } from '../../domain/types'
import { convertRounded } from '../../domain/fx'
import { isFireGoal } from '../../domain/goals'
import { tableQuery } from '../admin/adminQuery'
import { amountText, parseAmount } from '../admin/amount'
import { UNREAD_DATE } from '../admin/dateMask'
import type { GoalFields } from './GoalForm'

/** The goals rows with their rowid: what an edit names, and the keys a new goal picks among */
export const GOAL_ROWS = tableQuery<GoalRow & { rowid: number }>('goals')

/** A stored goal as the form shows it */
export const fieldsOf = (g: GoalRow): GoalFields => ({
  name: g.name, target: amountText(g.target), current: amountText(g.current), target_date: g.target_date, currency: g.currency, fire: isFireGoal(g) ? 'on' : '',
})

/** Read a goal draft once, returning either its row or the reason it cannot be saved. */
export function rowOf(data: GoalFields, id: string): { row: GoalRow; error: null } | { row: null; error: 'goalsPage.form.needName' | 'goalsPage.form.needMonth' | 'goalsPage.form.needAmount' } {
  const target = parseAmount(data.target).value
  const current = data.current.trim() === '' ? 0 : parseAmount(data.current).value
  if (!data.name.trim()) return { row: null, error: 'goalsPage.form.needName' }
  if (!data.target_date || data.target_date === UNREAD_DATE) return { row: null, error: 'goalsPage.form.needMonth' }
  if (target === null || current === null) return { row: null, error: 'goalsPage.form.needAmount' }
  return { row: { id, name: data.name.trim(), target, current, target_date: data.target_date, currency: data.currency, emoji: null }, error: null }
}

/** What the plan preview needs from the page */
export interface PreviewContext {
  /** The snapshot's goals in its base currency (goalsInBase) */
  goals: GoalRow[]
  saving: number | null
  rates: Record<string, number>
  base: string
  /** The plan's today: the snapshot's day */
  today: Date
  /** The family's expected return a year, a fraction (the snapshot's) */
  expectedReturn: number
  fmt: (v: number) => string
  /** The money on the bank accounts in the base currency, offered as what a goal already has; null — unknown, or amounts are hidden */
  liquid: number | null
}

/** The bank money no other goal counts yet, in the goal's currency and at most its target; null — nothing to offer (something is entered already) */
export function savedOffer(data: GoalFields, id: string, { goals, liquid, rates, base }: PreviewContext): number | null {
  if (liquid === null || (data.current.trim() !== '' && parseAmount(data.current).value !== 0)) return null
  const taken = goals.reduce((sum, g) => sum + (g.id === id ? 0 : g.current), 0)
  const free = convertRounded(liquid - taken, base, data.currency, rates)
  const target = parseAmount(data.target).value
  const offer = free === null || target === null || target <= 0 ? free : Math.min(free, target)
  return offer !== null && offer > 0 ? offer : null
}
