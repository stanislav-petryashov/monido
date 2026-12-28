import { useEffect, useRef, type ReactNode } from 'react'
import { IconArrowLeft } from '@tabler/icons-react'
import { Trans, useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  cashflowPeriodView, categoriesSince, categorySeries, categorySources, unsplitAccounts, type CategoryRow,
} from '../domain/cashflowPeriod'
import { capitalChangeView, type CapitalChangeView } from '../domain/capitalStory'
import { incomeFlow } from '../domain/incomeFlow'
import { periodMilestones } from '../domain/milestones'
import { ForecastPanel } from '../components/finance/ForecastPanel'
import { PageError } from '../components/PageError'
import { Disclosure, DisclosureGroup } from '../components/ui/Disclosure'
import { Link } from '../components/ui/Link'
import { PageSkeleton } from '../components/ui/Skeleton'
import { assetRecordPaths } from '../lib/assetRecords'
import { useDashboard } from '../lib/dashboardState'
import { PHONE, useMedia } from '../lib/media'
import { useHashFocus } from '../lib/pageFocus'
import { useMoney } from '../lib/privacy'
import { signed } from '../lib/pageHelpers'
import { useCan } from '../lib/rights'
import { useSnapshot } from '../lib/useFinanceData'
import { spendingQuery } from '../modules/cashflow/spendingWrites'
import '../styles/cashflow.css'
import { BandChart } from './cashflow/BandChart'
import { CapitalBridge } from './cashflow/CapitalBridge'
import { CapitalHistory } from './cashflow/CapitalHistory'
import { CategoryDetail } from './cashflow/CategoryDetail'
import { ExpensesCard } from './cashflow/ExpensesCard'
import { FlowKpis } from './cashflow/FlowKpis'
import { IncomeCard } from './cashflow/IncomeCard'
import { IncomeFlowCard } from './cashflow/IncomeFlowCard'
import { usePageState } from './cashflow/period'
import { PeriodControl } from './cashflow/PeriodControl'
import { periodLabel } from './cashflow/text'
import { fmtMonthOf } from '../lib/formatters'

/** 'YYYY-MM' → "April 2026" in the genitive the coverage lines need ("since April 2026") */
const sinceText = (t: (key: string, params?: Record<string, unknown>) => string, ym: string | null) =>
  (ym ? t('dates.monthYear', { month: fmtMonthOf(ym), year: ym.slice(0, 4) }) : null)

/**
 * Income and expenses over one period the person picks (a month by default, the last closed one): the KPIs against the
 * usual month and the band chart, where the money went by kind and category (a category opens in place, on a phone on
 * its own screen), where it came from and who, what changed in net worth as a waterfall with the records that moved,
 * and the forecast as a closed row. The finding
 * and the "Split" action are in the title row (CashflowTitle.tsx). With tracking off the page is one notice.
 */
export function CashFlow() {
  const { t } = useTranslation()
  const { fmt, fmtCompact } = useDashboard()
  const money = useMoney()
  const canEdit = useCan('edit')
  const compact = useMedia(PHONE)
  const [state, setState] = usePageState()
  const snapshotQuery = useSnapshot()
  const snapshot = snapshotQuery.data
  const records = useQuery({ ...spendingQuery, enabled: !!snapshot?.trackFlows }).data
  useHashFocus(!!snapshot)
  // "Open history" on the flow card: the category opens in the Expenses card, which then comes into view
  const scrollTo = useRef<number | null>(null)
  useEffect(() => {
    if (scrollTo.current === null) return
    // the row in the Expenses card, or on a phone the category's own screen, which replaced the page
    const row = document.getElementById(`cf-cat-${scrollTo.current}`)
    if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' })
    else document.getElementById('cf-category')?.scrollIntoView({ block: 'start' })
    scrollTo.current = null
  }, [state.category])

  if (snapshotQuery.isLoading) return <PageSkeleton />
  if (snapshotQuery.error || !snapshot) return <PageError onRetry={() => void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching} />
  // "What changed our net worth" for a period, closed under its total unless it is all the page has; a month picked in its
  // history becomes the page's period and the block's start comes into view
  const bridgeInView = () => document.getElementById('capital-change')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const capital = (cv: CapitalChangeView, initiallyOpen = false) => (
    <Disclosure title={t('capitalChange.title')} anchor="capital-change" focusable initiallyOpen={initiallyOpen}
      hint={'rows' in cv.change ? t('capitalChange.meta', { period: periodLabel(cv.months), change: signed(cv.change.end - cv.change.start, fmt) }) : undefined}>
      <CapitalBridge change={cv.change} story={cv.story} yard={cv.yard} periodName={periodLabel(cv.months)} recordPaths={assetRecordPaths()} fmt={fmt} base={snapshot.baseCurrency} milestones={periodMilestones(snapshot.milestones, cv.months)}>
        <Disclosure variant="inline" title={t('capitalChange.history.compare')}>
          <CapitalHistory history={cv.history} period={cv.months} band={state.kind === 'month' || state.kind === 'quarter'}
            onPick={m => { setState({ kind: 'month', month: m === cv.last ? null : m, category: null }); bridgeInView() }}
            fmt={fmt} fmtCompact={fmtCompact} compact={compact} />
        </Disclosure>
      </CapitalBridge>
    </Disclosure>
  )

  // with no flows to show: the period over the closed months and what changed net worth by balances
  const byBalances = (notice: ReactNode) => {
    const cv = capitalChangeView(snapshot.capitalChange, state.kind, state.month)
    return (
      <div className="cf-page">
        {notice}
        {cv && <>
          <section className="card card--p" aria-label={t('modules.cashflow.route')}>
            <PeriodControl kind={state.kind} end={cv.end} months={cv.months} all={cv.all} last={cv.last}
              onKind={kind => setState({ kind, category: null })} onMonth={m => setState({ month: m === cv.last ? null : m })} />
          </section>
          <DisclosureGroup>{capital(cv, true)}</DisclosureGroup>
        </>}
      </div>
    )
  }

  // the family does not track income and expenses (Settings → General): the notice, then what changed net worth by balances
  if (!snapshot.trackFlows) return byBalances(
    <div className="card card--p insight">
      <h2 className="insight__title">{t('pages.cashflow.trackingOff')}</h2>
      <p className="insight__text"><Trans i18nKey="pages.cashflow.trackingOffText" components={{ settings: <Link to="/settings/general" className="link-accent" /> }} /></p>
    </div>,
  )

  const view = cashflowPeriodView(snapshot, state.kind, state.month)
  // tracked, but no month has flows yet (history imported as balances): the empty note, then the block by balances
  if (!view) return byBalances(<div className="card card--p"><p className="empty empty--tile">{t('pages.cashflow.empty')}</p></div>)

  const name = periodLabel(view.months)
  const categorised = { spending: snapshot.spending.months, income: snapshot.income.months }
  const splitTo = canEdit ? `/cashflow/categories?month=${view.end}` : null
  const pick = (m: string) => setState({ month: m === view.last ? null : m })
  const opened = view.expenses.rows.find(r => r.id === state.category) ?? null
  const titleOf = (r: CategoryRow) => (r.kind === 'loan_payment' ? t('modules.cashflow.spending.loanPayments') : r.name)
  const detail = (r: CategoryRow) => (
    <CategoryDetail row={r} name={titleOf(r)} series={categorySeries(snapshot.spending.months, r.id)} months={view.months} periodName={name}
      sources={records ? categorySources(records, r.id, view.end) : null} members={snapshot.members} editTo={splitTo} fmt={fmt} moneyIn={money} />
  )

  // a phone opens the category on its own screen, the way back to the page above it
  if (compact && opened) return (
    <div className="cf-page">
      <button type="button" className="btn btn--ghost cf-back" onClick={() => setState({ category: null })}>
        <IconArrowLeft size={16} stroke={2} aria-hidden="true" />{t('modules.cashflow.route')}
      </button>
      <section className="card card--p cf-card" aria-labelledby="cf-category">
        <div className="card-hd--row cf-card__head"><h2 className="card-hd" id="cf-category">{titleOf(opened)}</h2><span className="cf-meta">{name}</span></div>
        {detail(opened)}
      </section>
    </div>
  )

  return (
    <div className="cf-page">
      <section className="card card--p" aria-label={t('modules.cashflow.route')}>
        <PeriodControl kind={state.kind} end={view.end} months={view.months} all={view.all} last={view.last}
          onKind={kind => setState({ kind, category: null })} onMonth={pick} />
        {view.flows && <FlowKpis flows={view.flows} usual={view.usual} first={view.months[0]} fmt={fmt} />}
        {view.months.length < view.calendarMonths && <p className="note">{t('cashflowPage.kpi.partialMonths', { count: view.months.length, total: view.calendarMonths })}</p>}
        <BandChart months={view.chart} period={view.months} selected={view.end} onPick={pick} fmt={fmt} fmtCompact={fmtCompact} compact={compact} />
      </section>

      <IncomeFlowCard periodName={name} fmt={fmt} compact={compact} splitTo={canEdit ? m => `/cashflow/categories?month=${m}` : null}
        flows={{ source: incomeFlow(view, snapshot.flowExtras, categorised, 'source'), person: incomeFlow(view, snapshot.flowExtras, categorised, 'person') }}
        onOpenCategory={id => {
          // the category already open does not change the state, so the effect would not run: scroll now
          if (id === state.category) document.getElementById(`cf-cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          else { scrollTo.current = id; setState({ category: id }) }
        }} />

      <div className="cf-grid">
        <ExpensesCard expenses={view.expenses} flows={view.flows} months={view.months} since={sinceText(t, categoriesSince(snapshot.spending.months))}
          accounts={records && view.months.length === 1 ? unsplitAccounts(records.accounts, view.end) : null}
          splitTo={splitTo} open={opened?.id ?? null} onToggle={id => setState({ category: id })} detail={detail} periodName={name} fmt={fmt} />
        {view.flows && <IncomeCard income={view.income} flows={view.flows} months={view.months} since={sinceText(t, categoriesSince(snapshot.income.months))}
          people={view.members} members={snapshot.members} splitTo={splitTo} fmt={fmt} />}
      </div>

      <DisclosureGroup>
        {(() => { const cv = capitalChangeView(snapshot.capitalChange, state.kind, view.end); return cv && capital(cv) })()}
        <Disclosure title={t('financialQuestions.forecast.question')} anchor="forecast"><ForecastPanel snapshot={snapshot} /></Disclosure>
      </DisclosureGroup>
    </div>
  )
}
