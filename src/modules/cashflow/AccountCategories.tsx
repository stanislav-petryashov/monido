import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { BarList } from '../../components/cards/BarList'
import { shiftMonth } from '../../domain/dates'
import { round2 } from '../../domain/fx'
import { directionOf, type CategoryDirection } from '../../domain/types'
import { useMoney } from '../../lib/privacy'
import type { AccountDetailProps } from '../client'
import { spendingQuery, useCategoryTitle } from './spendingWrites'

const P = 'modules.cashflow.accountCategories'
const SIDES: CategoryDirection[] = ['income', 'expense']

interface Side { total: number; byCategory: Map<number, number> }

/**
 * «Comes in» and «Goes out» in an account's detail (the module's `accountDetail`): the account's lines by category over
 * the 12 months up to the last closed one, a card each, the bars their shares of the card's total; what the lines leave of the months' totals is «Uncategorised». Nothing without a line in those months.
 */
export function AccountCategories({ account, lastMonth }: AccountDetailProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const title = useCategoryTitle()
  const titleId = useId()
  const data = useQuery(spendingQuery).data
  if (!data) return null
  const from = shiftMonth(lastMonth, -11)
  const months = data.accounts.filter(a => a.totals && a.bank === account.name && a.member === account.member && a.month >= from && a.month <= lastMonth)
  if (!months.some(m => m.items.length > 0)) return null

  const sides: Record<CategoryDirection, Side> = { income: { total: 0, byCategory: new Map() }, expense: { total: 0, byCategory: new Map() } }
  for (const m of months) {
    sides.income.total += (m.totals?.active ?? 0) + (m.totals?.passive ?? 0)
    sides.expense.total += m.totals?.expense ?? 0
    for (const item of m.items) {
      const category = data.categories.find(c => c.id === item.categoryId)
      if (!category) continue
      const side = sides[directionOf(category.flow)].byCategory
      side.set(category.id, (side.get(category.id) ?? 0) + item.amount)
    }
  }
  const money = (v: number) => masked(v, account.currency)

  return (
    <div className="record-pair">
      {SIDES.map(key => {
        const side = sides[key]
        const items = [...side.byCategory].map(([id, sum]) => ({ id, sum: round2(sum) })).sort((a, b) => b.sum - a.sum)
        const known = items.reduce((s, i) => s + i.sum, 0)
        const total = round2(side.total)
        if (total <= 0 && known <= 0) return null
        const rest = round2(Math.max(0, total - known))
        const base = Math.max(total, known)
        const row = (id: number, name: string, sum: number) => ({ key: id, name, pct: sum / base * 100, value: money(sum) })
        return (
          <section key={key} className="admin-panel" aria-labelledby={`${titleId}-${key}`}>
            <div className="panel-head">
              <h2 className="panel-title" id={`${titleId}-${key}`}>{t(`${P}.${key}`)}</h2>
              <span className="note">{months.length > 1 ? t(`${P}.overYear`, { amount: money(total) }) : money(total)}</span>
            </div>
            <BarList rows={[
              ...items.map(i => row(i.id, title(data.categories.find(c => c.id === i.id)!), i.sum)),
              // no category has id -1
              ...(rest > 0 ? [row(-1, t(`${P}.uncategorised`), rest)] : []),
            ]} />
          </section>
        )
      })}
    </div>
  )
}
