import { useTranslation } from 'react-i18next'
import { PageError } from '../../components/PageError'
import { PageSkeleton } from '../../components/ui/Skeleton'
import type { HealthKey } from '../../domain/types'
import { useDashboard } from '../../lib/dashboardState'
import { useHashFocus } from '../../lib/pageFocus'
import { compareView, type CompareView } from '../../lib/snapshotSelectors'
import { useSnapshot } from '../../lib/useFinanceData'
import { useAuth } from '../../lib/authState'
import { matchRoute, routesFor } from '../../routes'
import { HealthNoData } from './HealthInsights'
import { HealthCards, type CardExtras } from './HealthCards'
import { METRIC_OWNER } from './metricOwners'

/** The averages that differ from the row's own number: with one month of history they only repeat it. */
const otherWindows = (view: CompareView) => view.rows.filter(r => r.value !== view.value)

/** Financial health: a row per metric linking to its owner page, and beside them how many are fine and what to start with. */
export function HealthPage() {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const snapshot = useSnapshot()
  const demo = useAuth().mode === 'demo'
  // the card the address names takes the focus
  const target = useHashFocus(snapshot.data !== undefined)

  if (snapshot.isLoading) return <PageSkeleton />
  if (snapshot.error || !snapshot.data) return <PageError onRetry={() => void snapshot.refetch()} retrying={snapshot.isFetching} />

  const s = snapshot.data
  const routes = routesFor({ demo })
  const ownerLink = (key: HealthKey) => {
    const owner = METRIC_OWNER[key]
    if (!owner) return undefined
    // the page must be in the menu; the #section it names goes along
    const at = owner.indexOf('#')
    const route = matchRoute(at < 0 ? owner : owner.slice(0, at), routes)
    return route ? { to: owner, label: t('modules.health.moreOn', { page: t(route.title) }) } : undefined
  }
  // the emergency fund has no other owner: its card carries the comparison the compare card had
  const emergency = compareView(s, 'emergency_months', fmt)
  const emergencyRows = [
    { label: t('availability.allLiquid'), value: s.moneyAtHand !== null ? fmt(s.moneyAtHand) : t('common.noData') },
    ...otherWindows(emergency),
  ]
  const extras: CardExtras = key => ({
    id: key,
    target: key === target,
    link: key === 'emergency_months' ? { to: '/available-money', label: t('availability.reserveLink') } : ownerLink(key),
    // the report grades one month: the windows beside it show whether that month is typical
    rows: key === 'emergency_months' ? emergencyRows : key === 'savings_rate' ? otherWindows(compareView(s, 'savings_rate', fmt)) : undefined,
  })

  return s.health ? <HealthCards extras={extras} /> : <HealthNoData />
}
