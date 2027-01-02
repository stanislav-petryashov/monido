import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { expenseGroups, type CategoryPeriod, type CategoryRow, type PeriodFlows } from '../../domain/cashflowPeriod'
import { Link } from '../../components/ui/Link'
import { fmtMonthOf } from '../../lib/formatters'
import { categoryTitle, signed } from '../../lib/pageHelpers'
import { useMoney } from '../../lib/privacy'

const KEY = { mandatory: 'mandatory', loan_payment: 'loan', optional: 'optional', unallocated: 'unallocated' } as const

interface ExpensesCardProps {
  expenses: CategoryPeriod
  /** The name of the period they are compared with; null — the usual month */
  against: string | null
  /** How many months the page's usual month is of */
  usualMonths: number
  flows: PeriodFlows | null
  /** The period's months: a longer period compares its average month */
  months: string[]
  /** "April 2026" in the genitive the coverage line needs; null — no category ever */
  since: string | null
  /** The categories screen on the period's last month; null — a viewer, no link */
  splitTo: string | null
  /** The category opened under its row; null — none */
  open: number | null
  onToggle: (id: number | null) => void
  /** The opened category's detail, drawn under its row */
  detail: (row: CategoryRow) => ReactNode
  /** The period's name for the empty line */
  periodName: string
  fmt: (v: number) => string
}

/**
 * "Expenses by category": each kind with its sum over its categories, largest first, their bars against the largest
 * category, and beside them the difference from the usual month, or from the period chosen, when there is one. The unsplit remainder ends the list. A
 * category opens under its row; Escape or a second click closes it. A sum without a rate is unknown: "—", no bars, and the
 * card says why.
 */
export function ExpensesCard({ expenses, against, usualMonths, flows, months, since, splitTo, open, onToggle, detail, periodName, fmt }: ExpensesCardProps) {
  const { t } = useTranslation()
  const plain = useMoney()
  const rowRefs = useRef(new Map<number, HTMLButtonElement>())
  const groups = expenseGroups(expenses)
  const known = expenses.unallocated !== null && expenses.rows.every(r => r.value !== null)
  const compare = expenses.rows.some(r => r.usual !== null)
  // the categories may have a shorter history than the figures above, whose usual month the compare menu names
  const short = expenses.priorMonths.length < usualMonths
  const money = (v: number | null) => (v === null ? '—' : fmt(v))

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || open === null) return
    e.stopPropagation()
    rowRefs.current.get(open)?.focus()
    onToggle(null)
  }

  const deltaText = (r: CategoryRow) => (r.unsplit ? t('cashflowPage.expenses.notSplit') : r.usual === null ? t(against ? 'cashflowPage.expenses.noBase' : 'cashflowPage.expenses.noUsual') : r.delta === null ? '' : Math.round(r.delta) === 0 ? t(against ? 'cashflowPage.expenses.same' : 'cashflowPage.expenses.asUsual') : signed(r.delta, plain))

  return (
    <section className="card card--p" aria-labelledby="cf-expenses" onKeyDown={onKeyDown}>
      <div className="panel-head">
        <h2 className="panel-title" id="cf-expenses">{t('cashflowPage.expenses.title')}</h2>
        {compare && against && <span className="note">{t(months.length > 1 ? 'cashflowPage.expenses.comparedPerMonth' : 'cashflowPage.expenses.compared', { period: against })}</span>}
        {compare && !against && <span className="note" title={t('cashflowPage.expenses.usualHint')}>{short
          ? t(months.length > 1 ? 'cashflowPage.expenses.againstUsualShortPerMonth' : 'cashflowPage.expenses.againstUsualShort', { count: expenses.priorMonths.length, month: fmtMonthOf(months[0]) })
          : t(months.length > 1 ? 'cashflowPage.expenses.againstUsualPerMonth' : 'cashflowPage.expenses.againstUsual')}</span>}
      </div>
      {expenses.months.length === 0 ? (
        <p className="empty">{t('cashflowPage.expenses.empty', { period: periodName })}{splitTo && <>{' '}<Link to={splitTo} className="link-accent">{t('cashflowPage.expenses.split')}</Link></>}</p>
      ) : <>
        {expenses.months.length < months.length && since && (
          <p className="note">
            {t('cashflowPage.expenses.coverage', { start: since, count: expenses.months.length, of: months.length, amount: money(expenses.total), total: money(flows?.expense ?? null) })}
          </p>
        )}
        {!compare && !against && usualMonths > 0 && <p className="note">{t('cashflowPage.expenses.noCompare')}</p>}
        {!compare && against && <p className="note">{t('cashflowPage.expenses.noCompareBase', { period: against })}</p>}
        {!known && <p className="note">{t('cashflowPage.expenses.noRate')}</p>}
        <div className={compare ? 'cf-list' : 'cf-list cf-list--no-usual'}>
          {groups.map(g => (
            <Fragment key={g.kind}>
              <div className="cf-group"><h3>{t(`cashflowPage.expenses.${KEY[g.kind]}`)}</h3><span className="num">{money(g.amount)}</span></div>
              {g.rows.map(r => (
                <Fragment key={r.id}>
                  <button type="button" id={`cf-cat-${r.id}`} className={open === r.id ? 'cf-row cf-row--open' : 'cf-row'} aria-expanded={open === r.id}
                    ref={el => { if (el) rowRefs.current.set(r.id, el); else rowRefs.current.delete(r.id) }} onClick={() => onToggle(open === r.id ? null : r.id)}>
                    <span className="cf-row__name">{categoryTitle(t, r)}</span>
                    <span className="cf-row__bar progress-track" aria-hidden="true"><i style={{ width: `${r.bar}%` }} /></span>
                    <span className="cf-row__value num">{money(r.unsplit ? null : r.value)}</span>
                    {compare && <span className="cf-row__delta note">{deltaText(r)}</span>}
                  </button>
                  {open === r.id && detail(r)}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </div>
      </>}
    </section>
  )
}
