import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { CategoryPeriod, PeriodFlows, UsualMonth } from '../../domain/cashflowPeriod'
import type { IncomeFlow } from '../../domain/incomeFlow'
import { Link } from '../../components/ui/Link'
import { FactList } from '../../components/cards/FactList'
import { FigureMeter } from '../../components/ui/FigureMeter'
import { SideSplit } from '../../components/ui/SideSplit'
import { fmtMonth, fmtMonthName, fmtMonthOf, fmtPct } from '../../lib/formatters'
import { MoneyFlow } from './MoneyFlow'

interface FlowCardProps {
  flow: IncomeFlow
  /** null — a row of the period has no rate: there is no summary */
  flows: PeriodFlows | null
  /** The month the figures stand beside, and the name of its period; no name — the usual month */
  usual: UsualMonth | null
  against?: string | null
  income: CategoryPeriod
  /** The period's months with flows, oldest first, and how many calendar months it spans */
  months: string[]
  calendarMonths: number
  /** "October 2025" in the genitive the coverage line needs; null — no income category ever */
  since: string | null
  /** What the period's last month leaves without a category; null — nothing, or it is unknown */
  left: { month: string; expense: number | null; income: number | null } | null
  /** The categories screen on a month; null — a viewer, no link */
  splitTo: ((month: string) => string) | null
  periodName: string
  /** The dashboard's money, masked in privacy mode */
  fmt: (v: number) => string
}

const P = 'cashflowPage.flow'
const K = 'cashflowPage.kpi'
const ID = 'income'

/**
 * The page's first card: where the money came from and where it went as a diagram, and beside it the period in figures, the
 * savings rate first (what was taken from savings when the period overspent), with the way to split what has no category.
 * A problem (a missing rate, a month whose categories exceed its amounts) is said instead of a picture that would not add up.
 */
export function FlowCard({ flow, flows, usual, against: period = null, income, months, calendarMonths, since, left, splitTo, periodName, fmt }: FlowCardProps) {
  const { t } = useTranslation()
  const overspent = flows !== null && Math.round(flows.net) < 0
  const drawn = !('problem' in flow) && flow.uses.length > 0
  const oneOff = income.rows.filter(r => r.oneOff && r.value !== null && r.value !== 0)

  const problem = (): ReactNode => {
    if (!('problem' in flow)) return <p className="empty">{t(`${P}.empty`, { period: periodName })}</p>
    if (flow.problem !== 'linesExceed') return <p className="note">{t(`${P}.${flow.problem}`)}</p>
    const month = fmtMonth(flow.month)
    return <p className="note">{t(`${P}.linesExceed`, { month })}{splitTo && <>{' '}<Link to={splitTo(flow.month)} className="link-accent">{t(`${P}.linesExceedFix`, { month })}</Link></>}</p>
  }
  const main = <>
    <div className="panel-head">
      <h2 className="panel-title" id={ID} tabIndex={-1}>{t(`${P}.title`)}</h2>
      {drawn && flow.uses.some(u => u.share !== null) && <span className="note">{t(`${P}.shares`)}</span>}
    </div>
    {drawn ? <MoneyFlow flow={flow} fmt={fmt} /> : problem()}
    {income.months.length > 0 && income.months.length < months.length && since && <p className="note">{t('cashflowPage.income.coverage', { start: since, count: income.months.length, of: months.length })}</p>}
    {oneOff.length > 0 && <p className="note">{t('cashflowPage.income.oneOff', { amount: fmt(oneOff.reduce((n, r) => n + r.value!, 0)), names: oneOff.map(r => r.name).join(', ') })}</p>}
  </>
  if (!flows) return <section className="card card--p" aria-labelledby={ID}>{main}</section>

  const against = (pick: 'income' | 'expense') => {
    const params = { avg: fmt(flows.perMonth[pick]), usual: usual ? fmt(usual[pick]) : '', period }
    if (flows.months > 1) return t(!usual ? `${K}.average` : period ? `${K}.averageAgainst` : `${K}.averageUsual`, params)
    return usual && t(period ? `${K}.against` : `${K}.usual`, params)
  }
  const invested = 'problem' in flow ? 0 : flow.invested
  const facts = [
    { label: t(`${K}.income`), note: against('income'), value: fmt(flows.income) },
    { label: t(`${K}.expense`), note: against('expense'), value: fmt(flows.expense) },
    ...('problem' in flow ? [] : [
      { label: t(`${K}.paidDown`), note: t(`${K}.paidDownNote`), value: flow.paidDown },
      { label: t(`${K}.interest`), value: flow.interest },
      {
        label: t(invested < 0 ? `${K}.withdrawn` : `${K}.invested`), value: Math.abs(invested),
        note: invested <= 0 ? null : flows.net >= invested ? t(`${K}.fromSaved`) : flows.net <= 0 ? t(`${K}.fromAccountsAll`) : t(`${K}.fromAccounts`, { amount: fmt(invested - Math.max(0, flows.net)) }),
      },
    ].filter(x => Math.round(x.value) > 0).map(x => ({ ...x, value: fmt(x.value) }))),
  ]
  const splitText = () => {
    if (!left || left.expense === null || left.income === null) return null
    const expense = Math.round(left.expense) > 0, amount = fmt(expense ? left.expense : left.income)
    return months.length > 1 ? t('cashflowPage.split', { amount, month: fmtMonthName(left.month) }) : t(expense ? `${K}.splitExpense` : `${K}.splitIncome`, { amount })
  }
  const split = splitText()
  return (
    <section className="card card--p" aria-labelledby={ID}><SideSplit label={t('ux.summary')} side={<>
      {overspent
        ? <div className="cf-over"><span>{t(`${K}.spentMore`)}</span><strong>{fmt(-flows.net)}</strong><span>{t(`${K}.fromSavings`)}</span></div>
        : flows.rate !== null && <FigureMeter value={fmtPct(flows.rate)} pct={flows.rate}
          label={usual?.rate != null ? t(period ? `${K}.savedShareAgainst` : `${K}.savedShareUsual`, { rate: fmtPct(usual.rate), period }) : t(`${K}.savedShare`)} />}
      <FactList rows={facts.map(f => ({ ...f, key: f.label }))} />
      {split && left && splitTo && <Link to={splitTo(left.month)} className="btn btn--primary">{split}</Link>}
      {overspent && !('problem' in flow) && flow.newLoans.length > 0 && <p className="note">{t(`${P}.newLoans`, { names: flow.newLoans.join(', ') })}</p>}
      {months.length < calendarMonths && <p className="note">{t(`${K}.partialMonths`, { count: months.length, total: calendarMonths })}</p>}
      {usual && !period && <p className="note">{t(`${K}.usualNote`, { count: usual.months.length, month: fmtMonthOf(months[0]) })}</p>}
    </>}>{main}</SideSplit></section>
  )
}
