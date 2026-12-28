import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { expenseGroups, type CategoryPeriod, type CategoryRow, type PeriodFlows } from '../../domain/cashflowPeriod'
import { Link } from '../../components/ui/Link'
import { fmtPct } from '../../lib/formatters'
import { signed } from '../../lib/pageHelpers'

const KEY = { mandatory: 'mandatory', loan_payment: 'loan', optional: 'optional', unallocated: 'unallocated' } as const

interface ExpensesCardProps {
  expenses: CategoryPeriod
  flows: PeriodFlows | null
  /** The period's months and its kind's length: a longer period compares its average month */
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
 * "Where the money went": the kinds as one track (three ink greys and a hatch), then each kind with its sum and share
 * over its categories, largest first, their bars against the largest category; beside them the usual with the change in
 * ink when there is one. The unsplit remainder ends the list with the way to split it. A category opens under its row; Escape or a second click closes it. A sum without a rate is
 * unknown: "—", no track and no shares, and the card says why.
 */
export function ExpensesCard({ expenses, flows, months, since, splitTo, open, onToggle, detail, periodName, fmt }: ExpensesCardProps) {
  const { t } = useTranslation()
  const rowRefs = useRef(new Map<number, HTMLButtonElement>())
  const longer = months.length > 1
  const groups = expenseGroups(expenses)
  // unknown is not zero: an amount without a rate leaves the shares undrawn
  const known = groups.some(g => g.share !== null)
  // one month at the start of history has nothing to compare with; a longer period still has its average month
  const compare = longer || expenses.rows.some(r => r.usual !== null)
  const money = (v: number | null) => (v === null ? '—' : fmt(v))
  const split = splitTo && <Link to={splitTo} className="link-accent">{t('cashflowPage.expenses.split')}</Link>

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || open === null) return
    e.stopPropagation()
    rowRefs.current.get(open)?.focus()
    onToggle(null)
  }

  const usualText = (r: CategoryRow) => {
    if (!longer) return r.usual === null ? '—' : t('cashflowPage.expenses.usual', { usual: fmt(r.usual) })
    return r.usual === null ? t('cashflowPage.expenses.perMonth', { perMonth: money(r.perMonth) }) : t('cashflowPage.expenses.perMonthUsual', { perMonth: money(r.perMonth), usual: fmt(r.usual) })
  }
  const deltaText = (r: CategoryRow) => (r.delta === null ? '' : Math.round(r.delta) === 0 ? t('cashflowPage.expenses.asUsual') : signed(r.delta, fmt))

  return (
    <section className="card card--p cf-card" aria-labelledby="cf-expenses" onKeyDown={onKeyDown}>
      <div className="card-hd--row cf-card__head">
        <h2 className="card-hd" id="cf-expenses">{t('cashflowPage.expenses.title')}</h2>
        {expenses.months.length > 0 && <span className="cf-meta" title={expenses.usualMonths > 0 ? t('cashflowPage.expenses.usualHint') : undefined}>{expenses.usualMonths > 0
          ? t('cashflowPage.expenses.meta', { total: money(expenses.total), count: expenses.usualMonths })
          : money(expenses.total)}</span>}
      </div>
      {expenses.months.length === 0 ? (
        <p className="empty">{t('cashflowPage.expenses.empty', { period: periodName })}{split && <>{' '}{split}</>}</p>
      ) : <>
        {expenses.months.length < months.length && since && (
          <p className="note">
            {t('cashflowPage.expenses.coverage', { start: since, count: expenses.months.length, of: months.length, amount: money(expenses.total), total: money(flows?.expense ?? null) })}
            {expenses.rows.every(r => r.usual === null) && <>{' '}{t('cashflowPage.expenses.noCompare')}</>}
          </p>
        )}
        {!known && <p className="note">{t('cashflowPage.expenses.noRate')}</p>}
        {known && <div className="cf-track cf-track--tall" role="img" aria-label={t('cashflowPage.expenses.track')}>
          {groups.map(g => <i key={g.kind} className={`cf-kind--${KEY[g.kind]}`} style={{ width: `${g.share}%` }} />)}
        </div>}
        <div className={compare ? 'cf-list' : 'cf-list cf-list--no-usual'}>
          {groups.map(g => (
            <Fragment key={g.kind}>
              <div className="cf-group">
                <span><i className={`cf-swatch cf-kind--${KEY[g.kind]}`} />{t(`cashflowPage.expenses.${KEY[g.kind]}`)}{g.kind === 'unallocated' && split && <>{', '}{split}</>}</span>
                <span className="num">{money(g.amount)}</span>
                {g.share !== null && <span className="cf-group__share num">{fmtPct(g.share)}</span>}
              </div>
              {g.rows.map(r => (
                <Fragment key={r.id}>
                  <button type="button" id={`cf-cat-${r.id}`} className={open === r.id ? 'cf-row cf-row--open' : 'cf-row'} aria-expanded={open === r.id}
                    ref={el => { if (el) rowRefs.current.set(r.id, el); else rowRefs.current.delete(r.id) }} onClick={() => onToggle(open === r.id ? null : r.id)}>
                    <span className="cf-row__name">{r.kind === 'loan_payment' ? t('modules.cashflow.spending.loanPayments') : r.name}</span>
                    <span className="cf-row__bar" aria-hidden="true"><i style={{ width: `${r.bar}%` }} /></span>
                    <span className="cf-row__value num">{money(r.value)}</span>
                    {compare && <>
                      <span className="cf-row__usual">{usualText(r)}</span>
                      <span className="cf-row__delta delta">{deltaText(r)}</span>
                    </>}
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
