import { Link } from '../components/ui/Link'
import { Loading } from '../components/ui/Loading'
import { Suspense, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PeriodLine } from '../components/charts/PeriodLine'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { PageError } from '../components/PageError'
import { WarningsBanner } from '../components/WarningsBanner'
import { Disclosure, DisclosureGroup } from '../components/ui/Disclosure'
import { SegmentedPills } from '../components/ui/SegmentedPills'
import { PageSkeleton } from '../components/ui/Skeleton'
import { assetChanges, assetHistoryView, assetSeries, availablePeriods, currentHoldings, holdingGroups, ownerHoldings } from '../domain/assetChanges'
import type { AssetPeriod } from '../domain/types'
import { monthOf, monthsBetween } from '../domain/dates'
import { lazyWithChunks } from '../i18n/lazyWithChunks'
import { initialCapitalHistoryState } from '../lib/capitalHistory'
import { useDashboard } from '../lib/dashboardState'
import { fmtDayYear, fmtMonthYear, fmtPct } from '../lib/formatters'
import { useHashFocus } from '../lib/pageFocus'
import { ownerName } from '../lib/ownerName'
import { periodSuffix, signed } from '../lib/pageHelpers'
import { holdingHref } from '../lib/recordLink'
import { calculationWarnings } from '../lib/snapshotSelectors'
import { assetRecordPaths } from '../lib/assetRecords'
import '../styles/assets.css'
import { OwnerPanel } from './assets/OwnerPanel'
import { holdingKey, ownerKey } from './assets/tones'
import { useSnapshot } from '../lib/useFinanceData'

/** ECharts is heavy and the full history is a second look: it loads only when its disclosure is opened. */
const CapitalHistoryPanel = lazyWithChunks(() => import('../components/charts/CapitalHistoryPanel').then(m => ({ default: m.CapitalHistoryPanel })), 'planning')

const OVER = { month: 'common.overMonth', quarter: 'common.overQuarter', year: 'common.overYear' } as const

/** The chart's year: the last month and the twelve before it */
const YEAR = 13

/**
 * What the family owns: the total over one chart, then a panel per owner, what is held jointly first. A press on an owner,
 * an account or a property turns the figure and the chart to it; at the end the net-worth history (balances only, so it is
 * the core's).
 */
export function Assets() {
  const { t } = useTranslation()
  const { fmt, fmtCompact } = useDashboard()
  const [picked, setPeriod] = useState<AssetPeriod>('month')
  const [selected, setSelected] = useState<string | null>(null)
  const top = useRef<HTMLElement>(null)
  const snapshotQuery = useSnapshot()
  const snapshot = snapshotQuery.data
  const [historyState, setHistoryState] = useState(initialCapitalHistoryState)
  // kept here: the skeleton of a currency loading for the first time unmounts the disclosure
  const [historyOpen, setHistoryOpen] = useState(false)
  // a link to the section (/assets#history) opens it and lands on it
  useHashFocus(snapshot !== undefined)

  if (snapshotQuery.isLoading) return <PageSkeleton />
  if (snapshotQuery.error || !snapshot) return <PageError onRetry={() => void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching} />

  const capital = snapshot.capital
  const periods = availablePeriods(snapshot)
  // the picked period while it has a start, else the first that has
  const period = periods.includes(picked) ? picked : periods[0] ?? picked
  const changes = assetChanges(snapshot, period)
  const coverage = capital ? snapshot.capitalCoverage.find(c => c.month === monthOf(capital.date)) : undefined
  const totalKnown = changes ? changes.endComplete : coverage?.assetsKnown === true
  // one total for the headline and the shares
  const total = totalKnown ? changes ? changes.endTotal : capital?.assets ?? null : null
  const changeScopeKnown = coverage?.assetsKnown === true && (!changes || snapshot.capitalCoverage.find(c => c.month === changes.startMonth)?.assetsKnown === true)
  const historyView = assetHistoryView(snapshot)
  const holdings = capital ? changes?.holdings ?? currentHoldings(capital, snapshot) : []
  const groups = holdingGroups(holdings, !!coverage, changeScopeKnown)
  const owners = ownerHoldings(holdings, snapshot.members)
  const overLabel = !changes ? '' : period === 'all' ? t('common.overAll', { month: fmtMonthYear(changes.startMonth) }) : t(OVER[period])

  // what the figure and the chart show: everything until an owner or a holding is pressed, and again when it is gone
  const holding = holdings.find(h => holdingKey(h) === selected)
  const owner = owners.length > 1 ? owners.find(o => ownerKey(o.owner) === selected) : undefined
  const group = owner && groups.member.find(g => g.key === owner.owner)
  const shown = holding
    ? { name: holding.name, value: holding.valueKnown ? holding.valueBase : null, change: holding.changeKnown ? holding.change : null, start: holding.startBase }
    : group ? { name: group.key ? ownerName(group.key) : t('pages.netWorth.noMember'), value: group.valueKnown ? group.valueBase : null, change: group.changeKnown ? group.change : null, start: group.valueBase - group.change }
      : { name: owners.length > 1 ? t('pages.overview.balances.family') : `${t('metrics.assets.title')}${periodSuffix(capital?.date)}`, value: total, change: changes?.complete ? changes.change : null, start: changes?.startTotal ?? 0 }
  const figure = shown.value === null ? '—' : fmt(shown.value)
  const all = assetSeries(snapshot, holding ?? (owner ? { owner: owner.owner } : null))
  const year = all.slice(-YEAR)
  // a year without a single move is a flat line: the whole history says more
  const flat = all.length > YEAR && new Set(year.map(p => p.value)).size === 1
  const points = period === 'all' || flat ? all : year
  // before the first balance there is nothing to leave room for
  const line = points.slice(Math.max(0, points.findIndex(p => p.value !== null)))
  const record = holding && holdingHref(assetRecordPaths(), holding)
  const select = (key: string | null) => {
    setSelected(key === selected ? null : key)
    // on a phone the chart is above the panels: bring it into view with what it now shows
    top.current?.scrollIntoView?.({ block: 'nearest' })
  }
  // the span, not the entries: a month without balances has none, and "9 months since January" would read as ending in September
  const firstMonth = snapshot.history[0]?.date.slice(0, 7)
  const lastMonth = snapshot.history.at(-1)?.date.slice(0, 7)
  const historyHint = firstMonth && lastMonth ? t('pages.netWorth.historyHint', { count: monthsBetween(firstMonth, lastMonth) + 1, start: fmtMonthYear(firstMonth) }) : undefined

  return (
    <div>
      <WarningsBanner warnings={calculationWarnings(snapshot, ['capital'])} />
      {/* a period without balances at its start has nothing to compare with: it is not offered */}
      {changes ? (
        <div className="assets-period">
          {periods.length > 1 && <SegmentedPills overflow="scroll" ariaLabel={t('pages.assets.periodGroup')} items={periods} active={period} onSelect={setPeriod} label={p => t(`pages.assets.period.${p}`)} />}
          <span className="note">{t('pages.assets.since', { date: fmtDayYear(changes.startDate) })}</span>
        </div>
      ) : null}
      <section ref={top} className={line.length > 1 ? 'card card--p assets-top assets-top--chart' : 'card card--p assets-top'} aria-labelledby="assets-shown">
        <div aria-live="polite">
          <h2 className="panel-title" id="assets-shown">{shown.name}</h2>
          <div className="hl__value" role="region" tabIndex={0} aria-label={figure}>{figure}</div>
          {changes && shown.change !== null && (
            <p className="assets-top__change">{shown.change === 0 ? t('pages.assets.noChange') : signed(shown.change, fmt)} {overLabel}
              {shown.change !== 0 && shown.start > 0 && `, ${fmtPct((shown.change / shown.start) * 100, { sign: true })}`}</p>
          )}
          {capital && shown.value === null && <p className="note">{t('pages.assets.incomplete')}</p>}
          {!capital && <p className="empty">{t('pages.netWorth.empty')}</p>}
          {holding || owner ? <>
            {flat && period !== 'all' && <p className="note">{t('pages.assets.flatYear')}</p>}
            <div className="assets-top__more">
              {record && <Link to={record} className="link-accent">{t(holding.kind === 'account' ? 'pages.assets.openAccount' : 'pages.assets.openProperty')}</Link>}
              <button type="button" className="link-accent" onClick={() => select(null)}>{t(owners.length > 1 ? 'pages.assets.showFamily' : 'pages.assets.showAll')}</button>
            </div>
          </> : total !== null && total > 0 && (
            <dl className="assets-kinds">
              {groups.type.filter(g => g.valueBase > 0).map(g => (
                <div key={g.key}><dt>{t(`pages.assets.type.${g.key}`)}</dt><dd className="num">{fmtPct((g.valueBase / total) * 100)}</dd></div>
              ))}
            </dl>
          )}
        </div>
        {line.length > 1 && (
          <PeriodLine points={line} from={changes?.startMonth ?? null} fmtCompact={fmtCompact}
            label={t('pages.assets.chartLabel', { name: shown.name, start: fmtMonthYear(line[0].month), end: fmtMonthYear(line[line.length - 1].month) })} />
        )}
      </section>

      {holdings.length > 0 && (
        <div className="owner-panels">
          {owners.map(o => (
            <OwnerPanel key={o.owner} owner={o.owner} holdings={o.holdings} group={groups.member.find(g => g.key === o.owner)!} total={total} alone={owners.length === 1}
              members={snapshot.members} baseCurrency={snapshot.baseCurrency} compared={changes !== null} selected={selected} onSelect={select} fmt={fmt} />
          ))}
        </div>
      )}

      {/* one month has no history to draw */}
      {snapshot.history.length > 1 && <DisclosureGroup>
        <Disclosure title={t('pages.netWorth.history')} hint={historyHint} anchor="history" focusable initiallyOpen={historyOpen} onToggle={setHistoryOpen}>
          <ErrorBoundary fallback={<PageError />}>
            <Suspense fallback={<Loading className="reminder-state" />}>
              <CapitalHistoryPanel history={snapshot.history} unavailableMonths={historyView.unavailableCapital} state={historyState} onChange={setHistoryState}
                real={!snapshot.inflation ? { unavailable: 'no-inflation' } : snapshot.inflation.currency !== snapshot.baseCurrency ? { unavailable: 'other-currency', currency: snapshot.inflation.currency } : { ratePct: snapshot.inflation.ratePct }} />
            </Suspense>
          </ErrorBoundary>
        </Disclosure>
      </DisclosureGroup>}
    </div>
  )
}
