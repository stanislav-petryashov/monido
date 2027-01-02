import { useId } from 'react'
import { SegmentedPills } from '../ui/SegmentedPills'
import { Switch } from '../ui/Switch'
import { useTranslation } from 'react-i18next'
import type { HistoryPoint } from '../../domain/types'
import { inTodaysMoney, resolveCapitalHistory, type CapitalHistoryState, type CapitalHistoryPreset, type RealLine } from '../../lib/capitalHistory'
import { growthForHistory, growthTooEarly } from '../../lib/snapshotSelectors'
import { fmtMonth, fmtPct, fmtYears } from '../../lib/formatters'
import { useDashboard } from '../../lib/dashboardState'
import { Card } from '../ui/Card'
import { StatRow } from '../cards/StatRow'
import { AreaChart } from './AreaChart'
import '../../styles/finance.css'

const PRESETS: CapitalHistoryPreset[] = ['3m', '6m', '12m', 'all']
const label = (name: string) => `pages.netWorth.historyPanel.${name}`

/** What the family has and owes by month, net worth between them, and the growth over the period; in today's money the chart and the growth change together. */
export function CapitalHistoryPanel({ history, state, onChange, unavailableMonths, real }: { history: HistoryPoint[]; state: CapitalHistoryState; onChange: (state: CapitalHistoryState) => void; unavailableMonths?: readonly string[]; real?: RealLine }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const whyId = useId()
  const ratePct = real && 'ratePct' in real ? real.ratePct : null
  const inReal = state.real && ratePct !== null
  const { model, selectedMonth } = resolveCapitalHistory(inReal ? inTodaysMoney(history, ratePct) : history, state, unavailableMonths)
  const points = model.selected.flatMap(m => m.point ? [m.point] : [])
  const growth = growthForHistory(points), first = points[0], last = points[points.length - 1]
  const complete = !unavailableMonths || !model.selected.some(m => unavailableMonths.includes(m.month))
  const delta = complete && first && last && points.length > 1 ? last.netWorth - first.netWorth : null
  return <Card className="capital-history">
    {!history.length ? <p className="note">{t(label('empty'))}</p> : <>
      {unavailableMonths && model.selected.some(m => !m.point) && <p className="note">{t('pages.assets.incompleteHistory')}</p>}
      <div className="capital-history__top">
        {real && <div>
          <label className="switch-field">
            <Switch checked={inReal} disabled={ratePct === null} describedBy={ratePct === null ? whyId : undefined} label={t(label('capitalReal'))} onChange={next => onChange({ ...state, real: next })} />
            <span>{t(label('capitalReal'))}</span>
          </label>
          {'unavailable' in real && <span className="note" id={whyId}>{t(label(real.unavailable), { currency: 'currency' in real ? real.currency : '' })}</span>}
        </div>}
        <SegmentedPills ariaLabel={t(label('period'))} items={PRESETS} active={state.preset} label={p => t(label(p))}
          onSelect={p => onChange({ ...state, preset: p, selectedMonth: null })} />
      </div>
      {/* another control resets the hover and the announcement */}
      <AreaChart key={`${state.preset}|${inReal}`} model={model} selectedMonth={selectedMonth} height={260} onSelectMonth={month => onChange({ ...state, selectedMonth: month })} />
      <div className="capital-history__growth">
        {inReal && <p className="note">{t(label('realCaption'), { rate: fmtPct(ratePct, { digits: Number.isInteger(ratePct) ? 0 : 1 }) })}</p>}
        {delta !== null && Number.isFinite(delta) ? <>
          <p className="note">{t(label('actualDates'), { from: fmtMonth(first.date), to: fmtMonth(last.date) })}</p>
          <StatRow label={t(label('change'))} value={fmt(delta)} />
        </> : <p className="note">{t(label('insufficient'))}</p>}
        {complete && growth.cagrPct !== null && <>
          <StatRow label={t('pages.netWorth.growthOver', { count: growth.months, months: growth.months })} value={fmtPct(growth.cagrPct, { sign: true, preserveNonzero: true })} />
          <StatRow label={t('pages.netWorth.doubling')} value={fmtYears(growth.doublingYears)} />
          {growth.cagrPct <= 0 && <p className="note">{t('pages.netWorth.noDoubling')}</p>}
        </>}
        {delta !== null && growthTooEarly(history) && <p className="note">{t('pages.netWorth.growthLater')}</p>}
        <p className="note">{t(label('contributions'))}</p>
      </div>
    </>}
  </Card>
}
