import { SegmentedPills } from '../../components/ui/SegmentedPills'
import { Suspense, useMemo, useState } from 'react'
import { lazyWithChunks } from '../../i18n/lazyWithChunks'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { flowMonths, periodFlows, periodMonths } from '../../domain/cashflowPeriod'
import { monthOf, monthsBetween } from '../../domain/dates'
import { round2 } from '../../domain/fx'
import { selectedDeltas } from '../../domain/overviewBlocks'
import type { FinanceSnapshot } from '../../domain/types'
import { buildCapitalHistory, capitalPresetRange, type CapitalHistoryPreset } from '../../lib/capitalHistory'
import { useDashboard } from '../../lib/dashboardState'
import { fmtInMonth, fmtPct } from '../../lib/formatters'
import { usePrivacy } from '../../lib/privacy'
import { signed } from '../../lib/pageHelpers'
import { overviewComposition, overviewHistory } from './capitalBalances'
import '../../styles/accounts.css'
import '../../styles/finance.css'
import '../../styles/overview-capital.css'

const AreaChart = lazyWithChunks(() => import('../../components/charts/AreaChart').then(m => ({ default: m.AreaChart })), 'planning')

interface Props {
  snapshot: FinanceSnapshot
  owner: string | null
  setOwner: (owner: string | null) => void
  preset: CapitalHistoryPreset
  setPreset: (preset: CapitalHistoryPreset) => void
}

const key = (name: string) => 'pages.overview.balances.' + name
const presets = ['3m', '6m', '12m', 'all'] as const

const colors: Record<string, string> = { cash: 'var(--chart-2)', investments: 'var(--chart-3)', property: 'var(--chart-1)', other: 'var(--chart-5)' }
const labels: Record<string, string> = { cash: key('cash'), investments: key('investments'), property: 'accounts.class.real_estate', other: 'accounts.class.other' }

export function CapitalSummary({ snapshot, owner, setOwner, preset, setPreset }: Props) {
  const { t } = useTranslation()
  const { fmt, fmtCompact } = useDashboard()
  const { hidden } = usePrivacy()
  const [selected, setSelected] = useState<string | null>(null)
  const { history, partial } = useMemo(() => overviewHistory(snapshot, owner), [snapshot, owner])
  const model = useMemo(() => buildCapitalHistory(history, capitalPresetRange(history, preset), 'amount', [...partial]), [history, partial, preset])
  const c = snapshot.capital
  const composition = overviewComposition(snapshot, owner)
  if (!c || !composition) return <Card><p className="empty">{t('pages.netWorth.empty')}</p></Card>
  const month = monthOf(c.date)
  const latest = history.at(-1)
  const net = latest && monthOf(latest.date) === month && !partial.has(month) ? latest.netWorth : null
  const change = selectedDeltas(history, month, partial).month
  const money = (amount: number | null) => amount === null ? '—' : fmt(amount)
  const parts = Object.entries(composition.parts).filter(([type, amount]) => type !== 'other' || amount !== 0)
  const { assets, debts } = composition
  // what was put aside: of the closed month and of the twelve to it, the filter's person alone when one is chosen
  const flowRows = snapshot.cashflow.rows.filter(r => owner === null || r.member === owner)
  const closed = snapshot.asOf.closedMonth
  const flows = closed === null || !flowRows.length ? null : {
    month: closed, net: flowRows.some(r => r.month === closed) ? periodFlows(flowRows, [closed])?.net ?? null : null, year: periodFlows(flowRows, periodMonths(flowMonths(flowRows), closed, 'year'))?.net ?? null,
  }
  const { cash, investments } = composition.parts
  const savings = cash === null || investments === null ? null : round2(cash + investments)
  const activeMonth = model.selected.find(m => m.month === selected)?.month ?? model.selected.at(-1)?.month ?? null
  // between the first and the last known month of the period: the history may be shorter than the button says
  const known = model.selected.flatMap(m => m.point ?? [])
  const months = known.length > 1 ? monthsBetween(monthOf(known[0].date), monthOf(known.at(-1)!.date)) : 0
  let growth: string | null = null
  if (months > 0) {
    const start = known[0].netWorth, gained = known.at(-1)!.netWorth - start
    const amount = signed(gained, fmtCompact)
    growth = t(key(months === 12 ? 'growthYear' : preset === 'all' ? 'growthAll' : 'growthMonths'), {
      count: months, change: start > 0 ? `${amount} (${fmtPct(gained / start * 100, { sign: true })})` : amount,
    })
  }
  const owners = new Set(snapshot.members)
  // what has no owner is in the family's figures only
  for (const item of [...c.accounts, ...c.realEstate, ...c.loans]) if (item.member) owners.add(item.member)
  return <div className="overview-capital">
    <div className="overview-capital__filters">
      <SegmentedPills appearance="owners" ariaLabel={t('data.accounts.ownerFilter')}
        items={[null, ...owners]} active={owner} onSelect={m => { setOwner(m); setSelected(null) }}
        label={m => m === null ? t(key('family')) : <>
          <OwnerAvatar member={m} members={snapshot.members} />{m}
        </>} />
      <SegmentedPills ariaLabel={t('pages.netWorth.historyPanel.period')}
        items={presets} active={preset} onSelect={p => { setPreset(p); setSelected(null) }} label={p => t(key(p))} />
    </div>
    <div className="overview-capital__columns">
      <Card className="overview-capital__balance">
        <h2 className="overview__title">{t(key(owner === null ? 'familyCapital' : 'personalCapital'))}</h2>
        <strong className="overview-capital__total">{money(net)}</strong>
        <p className="note">{t(key('meaning'))}</p>
        {change !== null && <p className="note">{signed(change, fmt)} {fmtInMonth(month)}</p>}
        {partial.has(month) && <p className="note">{t('pages.overview.netWorthIncomplete')}</p>}
        <dl className="overview-capital__facts">
          {flows && <div>
            <dt>{t(key(flows.net !== null && flows.net < 0 ? 'overspentIn' : 'savedIn'), { inMonth: fmtInMonth(flows.month) })}</dt>
            <dd><strong>{money(flows.net === null ? null : Math.abs(flows.net))}</strong><small>{t(key('savedYear'), { amount: flows.year === null ? '—' : signed(flows.year, fmt) })}</small></dd>
          </div>}
          <div><dt>{t(key('savings'))}</dt><dd><strong>{money(savings)}</strong><small>{t(key('savingsOf'))}</small></dd></div>
        </dl>
        <dl className="overview-capital__composition">
          <div className="overview-capital__subtotal overview-capital__assets">
            <dt>{t(key('assets'))}</dt>
            <dd>{money(assets)}</dd>
            {!hidden && assets !== null && assets > 0 && parts.every(([, v]) => v !== null && v >= 0) && <dd aria-hidden="true" className="overview-capital__bar">
              {parts.filter(([, v]) => v).map(([type, value]) => <i key={type} style={{ flex: value ?? 0, backgroundColor: colors[type] }} />)}
            </dd>}
          </div>
          {parts.map(([type, value]) => <div key={type}><dt><i className="overview-capital__swatch" style={{ backgroundColor: colors[type] }} />{t(labels[type])}</dt><dd>{money(value)}</dd></div>)}
          <div className="overview-capital__subtotal"><dt>{t(key('debts'))}</dt><dd>{money(debts)}</dd></div>
        </dl>
      </Card>
      <Card className="overview-capital__chart">
        <h2 className="overview__title">{t(key('trend'))}</h2>
        {growth && <p className="note">{growth}</p>}
        {model.selected.some(m => m.point)
          ? <Suspense fallback={<div style={{ height: 240 }} aria-busy="true" />}><AreaChart overview model={model} visibleSeries={['capital']} selectedMonth={activeMonth} onSelectMonth={setSelected} height={240} /></Suspense>
          : <p className="note">{t('pages.netWorth.historyPanel.missingMonth')}</p>}
      </Card>
    </div>
  </div>
}
