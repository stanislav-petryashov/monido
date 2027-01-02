import { IconArrowsExchange, IconBuilding, IconBuildingBank, IconChartLine, IconChevronRight, IconCreditCard, IconCurrencyDollar, IconPigMoney, IconQuestionMark, type TablerIcon } from '@tabler/icons-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Avatar } from '../../components/ui/Avatar'
import { Link } from '../../components/ui/Link'
import { SegmentedPills } from '../../components/ui/SegmentedPills'
import { isMonthChange } from '../../domain/capitalChange'
import { shiftMonth } from '../../domain/dates'
import { isMaterialGap } from '../../domain/monthClose'
import { monthFlow } from '../../domain/financialAnalysis'
import { round2 } from '../../domain/fx'
import type { ChangeRowKey, FinanceSnapshot, MonthChange } from '../../domain/types'
import { monthTitle } from '../../i18n/dates'
import { useDashboard } from '../../lib/dashboardState'
import { categoryTitle, signed } from '../../lib/pageHelpers'
import { usePrivacy } from '../../lib/privacy'
import { useCan } from '../../lib/rights'
import '../../styles/record-detail.css'
import '../../styles/household-review.css'
import { capitalize, fmtInMonth, fmtMonthName } from '../../lib/formatters'

const ICONS: Record<ChangeRowKey, TablerIcon> = {
  saved: IconPigMoney, accounts: IconBuildingBank, debtPaid: IconCreditCard, earlyInterest: IconCreditCard, investments: IconChartLine,
  fx: IconCurrencyDollar, property: IconBuilding, moves: IconArrowsExchange, unexplained: IconQuestionMark,
}
/** What a cause is made of: the records behind it by name, the two largest and how many more */
function about(change: MonthChange, id: ChangeRowKey): string | undefined {
  if (!(id in change.items)) return undefined
  const items = [...(change.items[id as keyof MonthChange['items']] ?? [])].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
  return twoNames(items)
}
function twoNames(items: readonly { name: string }[]): string | undefined {
  const names = [...new Set(items.map(i => i.name))]
  return names.slice(0, 2).join(', ') + (names.length > 2 ? `, +${names.length - 2}` : '') || undefined
}

const views = ['capital', 'spending'] as const
const key = (name: string) => `pages.overview.household.${name}`

export function HouseholdReview({ snapshot }: { snapshot: FinanceSnapshot }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const { hidden } = usePrivacy()
  const canEdit = useCan('edit')
  const [selected, setSelected] = useState<typeof views[number]>('capital')
  const [expanded, setExpanded] = useState(false)
  const changes = snapshot.capitalChange
  const latest = changes.at(-1)
  const month = latest?.month ?? snapshot.asOf.closedMonth
  // the first month has nothing before it to compare with
  const change = latest && (isMonthChange(latest) || latest.reason !== 'no_previous') ? latest : undefined
  if (!month) return null

  const prevMonth = shiftMonth(month, -1)
  const prevChange = changes.find(c => c.month === prevMonth)
  const hasSpending = snapshot.trackFlows && snapshot.cashflow.rows.some(r => r.month === month)
  if (!change && !hasSpending) return null
  const capital = change && (!hasSpending || selected === 'capital')
  const flow = hasSpending ? monthFlow(snapshot, month) : null
  const categories = snapshot.spending.months.find(s => s.month === month)
  const rows: { id: string; name: string; amount: number; icon?: TablerIcon; about?: string }[] = []
  /** The accounts that may explain the unexplained, the one that moved most first */
  const suspects = change && isMonthChange(change) ? twoNames(change.candidates.filter(c => c.reason === 'no_record').sort((a, b) => Math.abs(b.change) - Math.abs(a.change))) : undefined
  let total: number | null = null
  let previous: number | null = null
  /** What no category explains yet: said last, outside the bars' scale */
  let rest = 0
  let note: string | undefined
  if (capital && change) {
    if (isMonthChange(change)) {
      total = change.end - change.start
      previous = prevChange && isMonthChange(prevChange) ? prevChange.end - prevChange.start : null
      // what does not add up is the same figure as in "Close month": the investments whose deposits are not entered apart
      const noDeposits = change.items.noDeposits ?? [], apart = round2(noDeposits.reduce((sum, i) => sum + i.amount, 0))
      if (Math.round(apart)) rows.push({ id: 'noDeposits', name: t('capitalChange.rows.noDeposits'), amount: apart, icon: ICONS.investments, about: twoNames(noDeposits) })
      for (const [id, value] of Object.entries(change.rows)) {
        const amount = id === 'unexplained' ? round2(value - apart) : value
        // under half a unit is rounding, not a cause
        if (Math.round(amount)) rows.push({ id, name: t(`capitalChange.rows.${id === 'saved' && amount < 0 ? 'overspent' : id}`), amount, icon: ICONS[id as ChangeRowKey], about: id === 'unexplained' ? suspects && t(key('check'), { names: suspects }) : about(change, id as ChangeRowKey) })
      }
    } else {
      note = capitalize(t(`capitalChange.gap.${change.reason}`, { month: monthTitle(t, change.at ?? month) }))
    }
  } else {
    total = flow?.expense ?? null
    previous = monthFlow(snapshot, prevMonth)?.expense ?? null
    if (!flow) note = t(key('incomplete'))
    else if (categories && (categories.unallocatedBase === null || categories.categories.some(c => c.amountBase === null))) {
      note = t('cashflowPage.expenses.noRate')
    } else {
      for (const c of categories?.categories ?? []) {
        if (c.amountBase) rows.push({ id: String(c.categoryId), name: categoryTitle(t, c), amount: c.amountBase })
      }
      // a month with no line at all is not in the categorised months: its loan payments still have their category
      const loans = categories ? 0 : snapshot.cashflow.rows.filter(r => r.loan && r.month === month).reduce((sum, r) => sum + (r.expenseBase ?? 0), 0)
      if (loans) rows.push({ id: 'loans', name: categoryTitle(t, { kind: 'loan_payment', name: '' }), amount: loans })
      rest = categories?.unallocatedBase ?? round2(flow.expense - loans)
    }
  }
  rows.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
  const max = Math.abs(rows[0]?.amount ?? 0)
  const visible = capital || expanded ? rows : rows.slice(0, 4)
  const amountText = (v: number) => capital ? signed(v, fmt) : fmt(v)
  const period = month.slice(0, 4) === snapshot.asOf.today.slice(0, 4) ? fmtMonthName(month) : monthTitle(t, month)
  const title = t(key('title'), { month: period })
  // a gap worth a look leads to the month's own page, where it can be opened again: only the last closed month can
  const fixable = (id: string, amount: number) => id === 'unexplained' && canEdit && month === snapshot.asOf.closedMonth && flow !== null && isMaterialGap(amount, flow.income + flow.expense)

  return <section className="card card--p household-review" aria-labelledby="household-review-title">
    <header className="panel-head">
      <h2 className="panel-title" id="household-review-title">{title}</h2>
      {change && hasSpending && <SegmentedPills items={views} active={selected} onSelect={setSelected} ariaLabel={title}
        label={v => v === 'capital' ? t(key('capital')) : t('charts.expenses')} />}
    </header>
    <p className="household-review__sum">
      <strong className="household-review__total num">{total === null ? '—' : amountText(total)}</strong>
      <span className="note">{previous === null ? t(key('month')) : t(key('monthVs'), { inMonth: fmtInMonth(prevMonth), amount: amountText(previous) })}</span>
    </p>
    {note ? <p className="note">{note}</p> : (rows.length > 0 || rest !== 0) && <>
      <ul className="row-list household-review__rows">{visible.map(row => <li key={row.id} className="row-list__row">
        {row.icon && <Avatar icon={row.icon} color={fixable(row.id, row.amount) ? 'warning' : 'primary'} size="md" />}
        <div className="row-list__text">
          <strong>{fixable(row.id, row.amount)
            ? <Link to="/close?fix=1" className="row-press" aria-label={`${row.name}, ${amountText(row.amount)}. ${t('data.close.reopen', { month: fmtMonthName(month) })}`}>{row.name}</Link>
            : row.name}</strong>
          {row.about && <span className="note">{row.about}</span>}
          {!hidden && <div aria-hidden="true" className={`household-review__track${capital ? ' household-review__track--signed' : ''}`}>
            <i className={row.amount < 0 ? 'is-negative' : undefined} style={{ width: `${Math.abs(row.amount) / max * (capital ? 50 : 100)}%` }} />
          </div>}
        </div>
        <span className="row-list__value">{amountText(row.amount)}</span>
        {fixable(row.id, row.amount) && <IconChevronRight className="household-review__go" size={16} stroke={2} aria-hidden="true" />}
      </li>)}
        {rest !== 0 && <li className="row-list__row">
          <span className="row-list__text note">{canEdit ? <Trans i18nKey="pages.overview.household.split" components={{ split: <Link to={`/cashflow/categories?month=${month}`} className="link-accent" /> }} /> : t('cashflowPage.expenses.unallocated')}</span>
          <span className="row-list__value">{fmt(rest)}</span>
        </li>}
      </ul>
      {!capital && rows.length > 4 && <button type="button" className="btn btn--quiet btn--flush" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {t(key(expanded ? 'less' : 'all'), { total: rows.length })}
      </button>}
    </>}
  </section>
}
