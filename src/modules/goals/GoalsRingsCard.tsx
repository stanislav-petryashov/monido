import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { Ring } from '../../components/ui/Ring'
import { lackPerMonth } from '../../domain/goals'
import { useDashboard } from '../../lib/dashboardState'
import { useSnapshot } from '../../lib/useFinanceData'

/** Rings across the card: more goals are on the Goals page */
const MAX_GOALS = 3

/** The goals module's card on Overview: a ring per goal (the first three, in the snapshot's order), what is saved of the target, and how much a month the goals lack. */
export function GoalsRingsCard() {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const goals = useSnapshot(s => s.goals).data
  if (!goals) return null
  // the Goals page's own figure: only the goals that miss their deadlines lack money
  const lack = lackPerMonth(goals.plan.allocations)
  const money = (v: number | null) => (v === null ? '—' : fmt(v))
  return (
    <Card className="rings-card">
      <h3 className="overview__title">{t('pages.overview.family.goals')}</h3>
      <ul className="rings">
        {goals.items.slice(0, MAX_GOALS).map(g => (
          <li key={g.id} className="rings__item">
            <Ring size={104} pct={g.targetBase && g.currentBase !== null ? (g.currentBase / g.targetBase) * 100 : 0} label={g.name} />
            <span className="rings__name" title={g.name}>{g.name}</span>
            <span className="rings__meta">{t('pages.overview.family.amount', { current: money(g.currentBase), target: money(g.targetBase) })}</span>
          </li>
        ))}
      </ul>
      {Math.round(lack) > 0 && <p className="overview-deadline">{t('pages.overview.family.short', { amount: fmt(lack) })}</p>}
    </Card>
  )
}
