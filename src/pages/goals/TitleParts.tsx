// The Goals title row (RouteDef.subtitle and .primary): the plan's finding and «Add goal». Loaded with the planning chunk
// (GoalsTitle.tsx), not with the first screen.
import { useTranslation } from 'react-i18next'
import { Freshness } from '../../components/layout/Freshness'
import { useCan } from '../../lib/rights'
import { useSnapshot } from '../../lib/useFinanceData'
import { setQueryParams } from '../../lib/queryAddress'

/** The subtitle: why the goals have no forecast, or that there is none yet */
export function GoalsFinding() {
  const { t } = useTranslation()
  const snapshot = useSnapshot().data
  if (!snapshot) return <Freshness />
  const plan = snapshot.goals.plan
  const count = snapshot.goals.items.length
  if (count === 0) return <>{t('goalsPage.findingNone')}</>
  if (count > 1 && plan.monthlySavingsBase === null) return <>{t(snapshot.trackFlows ? 'goalsPage.onTimeNoMonths' : 'goalsPage.onTimeOff')}</>
  return null
}

/** The title row's «Add goal»: opens the new-goal dialog through `?new=1`. None for a viewer */
export function AddGoal() {
  const { t } = useTranslation()
  const canEdit = useCan('edit')
  if (!canEdit) return null
  return (
    <button type="button" className="btn btn--primary" onClick={() => setQueryParams({ new: '1' })}>
      {t('goalsPage.add')}
    </button>
  )
}
