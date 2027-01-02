import { useContext, type ReactNode } from 'react'
import { IconArrowLeft } from '@tabler/icons-react'
import { Trans, useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { categoriesSince, categorySeries, categorySources, type CategoryRow } from '../domain/cashflowPeriod'
import { unsplitTotals } from '../domain/unsplitTotals'
import { spendingRoom } from '../domain/spendingRoom'
import { incomeFlow } from '../domain/incomeFlow'
import { capitalChangeView, type CapitalChangeView } from '../domain/capitalStory'
import { periodMilestones } from '../domain/milestones'
import { ForecastPanel } from '../components/finance/ForecastPanel'
import { PageError } from '../components/PageError'
import { Disclosure, DisclosureGroup } from '../components/ui/Disclosure'
import { Link } from '../components/ui/Link'
import { OwnerAvatar } from '../components/ui/OwnerAvatar'
import { PillsOrMenu } from '../components/ui/PillsOrMenu'
import { PageSkeleton } from '../components/ui/Skeleton'
import { assetRecordPaths } from '../lib/assetRecords'
import { useDashboard } from '../lib/dashboardState'
import { AreaMenuSlot } from '../lib/filterRow'
import { PHONE, useMedia } from '../lib/media'
import { useHashFocus } from '../lib/pageFocus'
import { ownerName } from '../lib/ownerName'
import { useMoney } from '../lib/privacy'
import { categoryTitle, signed } from '../lib/pageHelpers'
import { useCan } from '../lib/rights'
import { useSnapshot } from '../lib/useFinanceData'
import { spendingQuery } from '../modules/cashflow/spendingWrites'
import '../styles/cashflow.css'
import { CapitalBridge } from './cashflow/CapitalBridge'
import { CapitalHistory } from './cashflow/CapitalHistory'
import { CategoryDetail } from './cashflow/CategoryDetail'
import { CompareMenu } from './cashflow/CompareMenu'
import { ExpensesCard } from './cashflow/ExpensesCard'
import { FlowCard } from './cashflow/FlowCard'
import { MonthLines } from './cashflow/MonthLines'
import { PeopleCard } from './cashflow/PeopleCard'
import { pageView, usePageState } from './cashflow/period'
import { PeriodControl } from './cashflow/PeriodControl'
import { SpendingRoomCard } from './cashflow/SpendingRoomCard'
import { periodLabel } from './cashflow/text'
import { shiftMonth } from '../domain/dates'
import { fmtMonthName, fmtMonthOf } from '../lib/formatters'

/** 'YYYY-MM' → "April 2026" in the genitive the coverage lines need ("since April 2026") */
const sinceText = (t: (key: string, params?: Record<string, unknown>) => string, ym: string | null) =>
  (ym ? t('dates.monthYear', { month: fmtMonthOf(ym), year: ym.slice(0, 4) }) : null)

/**
 * Income and expenses over one period (a month by default, the last closed one) for the family or one of its people: where
 * the money came from and where it went as a diagram with the period's figures beside it, the expenses by category (a
 * category opens in place, on a phone on its own screen), income and expenses by month, who saved what, and for the family
 * what changed in net worth and the forecast as closed rows. With
 * tracking off the page is one notice.
 */
export function CashFlow() {
  const { t } = useTranslation()
  const { fmt, fmtCompact } = useDashboard()
  const money = useMoney()
  const canEdit = useCan('edit')
  const compact = useMedia(PHONE)
  const areaMenu = useContext(AreaMenuSlot)
  const [state, setState] = usePageState()
  const snapshotQuery = useSnapshot()
  const snapshot = snapshotQuery.data
  const records = useQuery({ ...spendingQuery, enabled: !!snapshot?.trackFlows }).data
  useHashFocus(!!snapshot)
  if (snapshotQuery.isLoading) return <PageSkeleton />
  if (snapshotQuery.error || !snapshot) return <PageError onRetry={() => void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching} />
  // "What changed our net worth" for a period, closed under its total unless it is all the page has; a month picked in its
  // history becomes the page's period and the block's start comes into view
  const bridgeInView = () => document.getElementById('capital-change')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const capital = (cv: CapitalChangeView, initiallyOpen = false) => (
    <Disclosure title={t('capitalChange.title')} anchor="capital-change" focusable initiallyOpen={initiallyOpen}
      hint={'rows' in cv.change ? signed(cv.change.end - cv.change.start, fmt) : undefined}>
      <CapitalBridge change={cv.change} story={cv.story} yard={cv.yard} periodName={periodLabel(cv.months)} recordPaths={assetRecordPaths()} fmt={fmt} base={snapshot.baseCurrency} milestones={periodMilestones(snapshot.milestones, cv.months)}>
        <Disclosure variant="inline" title={t('capitalChange.history.title')}>
          <CapitalHistory history={cv.history} period={cv.months} band={state.kind === 'month' || state.kind === 'quarter'}
            onPick={m => { setState({ kind: 'month', month: m === cv.last ? null : m, category: null }); bridgeInView() }}
            fmt={fmt} compact={compact} />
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
          <PeriodControl kind={state.kind} end={cv.end} months={cv.months} all={cv.all} last={cv.last}
            onKind={kind => setState({ kind, category: null })} onMonth={m => setState({ month: m === cv.last ? null : m })} />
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

  const { people, person, own, view } = pageView(snapshot, state)
  const room = spendingRoom(snapshot)
  // tracked, but no month has flows yet (history imported as balances): the empty note, then the block by balances
  if (!view) return byBalances(<div className="card card--p"><p className="empty empty--tile">{t('pages.cashflow.empty')}</p></div>)

  const name = periodLabel(view.months)
  const against = view.compare.vs === 'usual' ? null : periodLabel(view.compare.base?.months ?? [])
  // the categories may start inside the base: they are compared with its months that have them
  const splitAgainst = against && periodLabel(view.expenses.priorMonths.length ? view.expenses.priorMonths : view.compare.base?.months ?? [])
  const splitTo = canEdit ? (m: string) => `/cashflow/categories?month=${m}` : null
  const pick = (m: string) => setState({ month: m === view.last ? null : m })
  const opened = view.expenses.rows.find(r => r.id === state.category) ?? null
  const titleOf = (r: CategoryRow) => categoryTitle(t, r)
  const detail = (r: CategoryRow) => (
    <CategoryDetail row={r} against={splitAgainst} name={titleOf(r)} series={categorySeries(own.spending.months, r.id)} months={view.months} periodName={name}
      sources={records ? categorySources(records, r.id, view.end, person) : null} members={snapshot.members} editTo={splitTo?.(view.end) ?? null} fmt={fmt} moneyIn={money} />
  )

  // a phone opens the category on its own screen, the way back to the page above it
  if (compact && opened) return (
    <div className="cf-page">
      <button type="button" className="btn btn--ghost cf-back" onClick={() => setState({ category: null })}>
        <IconArrowLeft size={16} stroke={2} aria-hidden="true" />{t('modules.cashflow.route')}
      </button>
      <section className="card card--p" aria-labelledby="cf-category">
        <div className="panel-head"><h2 className="panel-title" id="cf-category">{titleOf(opened)}</h2><span className="note">{name}</span></div>
        {detail(opened)}
      </section>
    </div>
  )

  return (
    <div className="cf-page">
      <div className="filter-row">
        {compact && <div ref={areaMenu} className="filter-row__area" />}
        {people.length > 0 && <PillsOrMenu overflow="scroll" ariaLabel={t('cashflowPage.people.whose')} text={m => (m === null ? t('pages.overview.balances.family') : ownerName(m))} items={[null, ...people]} active={person}
          onSelect={who => setState({ who, category: null })} label={m => (m === null ? t('pages.overview.balances.family') : <><OwnerAvatar member={m} members={snapshot.members} />{ownerName(m)}</>)} />}
        <PeriodControl kind={state.kind} end={view.end} months={view.months} all={view.all} last={view.last}
          onKind={kind => setState({ kind, category: null })} onMonth={pick}>
          <CompareMenu compare={view.compare} onChange={vs => setState({ vs })} />
        </PeriodControl>
      </div>

      <FlowCard flow={incomeFlow(view.flows, own.income.months, view.months, snapshot.flowExtras, person)} flows={view.flows} usual={view.compare.base} against={against} income={view.income}
        months={view.months} calendarMonths={view.calendarMonths} since={sinceText(t, categoriesSince(own.income.months))} left={unsplitTotals(own, view.end)}
        splitTo={splitTo} periodName={name} fmt={fmt} />

      <div className="cf-grid">
        {/* of the last twelve closed months whatever the period, and the family's: its goals belong to no one person */}
        {person === null && room && <SpendingRoomCard room={room} period={view.flows && state.kind !== 'all' ? { months: view.months, flows: view.flows } : null} fmt={fmt} />}
        <ExpensesCard expenses={view.expenses} against={splitAgainst} usualMonths={view.usual?.months.length ?? 0} flows={view.flows} months={view.months} since={sinceText(t, categoriesSince(own.spending.months))}
          splitTo={splitTo?.(view.end) ?? null} open={opened?.id ?? null} onToggle={id => setState({ category: id }, compact)} detail={detail} periodName={name} fmt={fmt} />
        <div className="cf-grid__col">
          {/* one month makes no line: the first of the history, or the only one */}
          {view.chart.length > 1 && <MonthLines months={view.chart} onPick={pick} fmt={fmt} fmtCompact={fmtCompact} />}
          {view.all.length < 2 && <p className="note">{t('cashflowPage.chart.later', { month: fmtMonthName(shiftMonth(view.last, 1)) })}</p>}
          {person === null && view.members.length > 1 && <PeopleCard people={view.members} members={snapshot.members} fmt={fmt} />}
          {/* net worth is the family's: one person's page has neither its change nor the forecast */}
          {person === null && <DisclosureGroup>
            {(() => { const cv = capitalChangeView(snapshot.capitalChange, state.kind, view.end); return cv && capital(cv) })()}
            <Disclosure title={t('financialQuestions.forecast.question')} anchor="forecast"><ForecastPanel snapshot={snapshot} /></Disclosure>
          </DisclosureGroup>}
        </div>
      </div>
    </div>
  )
}
