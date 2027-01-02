import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { Link } from '../../components/ui/Link'
import { Ring } from '../../components/ui/Ring'
import { extraForAll } from '../../domain/goals'
import { monthPhrase } from '../../i18n/dates'
import { useDashboard } from '../../lib/dashboardState'
import { useSnapshot } from '../../lib/useFinanceData'

/** Rings across the card: more goals are on the Goals page */
const MAX_GOALS = 3

/** The goals module's card on Overview: a ring per goal (the first three, in the snapshot's order), what is saved of the target (and by when, for one or two goals), and how much a month the goals lack. */
export function GoalsRingsCard() {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const snapshot = useSnapshot().data
  const lack = useMemo(() => (snapshot ? extraForAll(snapshot, snapshot.goals.plan.monthlySavingsBase) : null), [snapshot])
  const goals = snapshot?.goals
  if (!goals) return null
  const money = (v: number | null) => (v === null ? '—' : fmt(v))
  const amount = (g: typeof goals.items[number]) => t('pages.overview.family.amount', { current: money(g.currentBase), target: money(g.targetBase) })
  // one or two goals leave room for the month they are due
  const roomy = goals.items.length < MAX_GOALS
  return (
    <Card className="card--p rings-card">
      <div className="panel-head"><h2 className="panel-title">{t('pages.overview.family.goals')}</h2>
        {goals.items.length > MAX_GOALS && <Link to="/goals" className="link-quiet note">{t('pages.overview.family.allGoals', { total: goals.items.length })}</Link>}</div>
      <ul className="rings">
        {goals.items.slice(0, MAX_GOALS).map(g => (
          <li key={g.id} className="rings__item">
            <Ring size={104} pct={g.targetBase && g.currentBase !== null ? (g.currentBase / g.targetBase) * 100 : 0} label={g.name} />
            <span className="rings__name" title={g.name}>{g.name}</span>
            <span className="rings__meta">{roomy ? t('pages.overview.family.amountBy', { amount: amount(g), by: monthPhrase(t, 'byMonth', g.target_date) }) : amount(g)}</span>
          </li>
        ))}
      </ul>
      {lack !== null && <p className="overview-deadline">{t(`pages.overview.family.${goals.items.length === 1 ? 'shortOne' : 'short'}`, { amount: fmt(lack) })}</p>}
    </Card>
  )
}
