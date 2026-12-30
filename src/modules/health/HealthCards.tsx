import { Trans, useTranslation } from 'react-i18next'
import { StatusCard, type StatusCardProps } from '../../components/cards/StatusCard'
import { Link } from '../../components/ui/Link'
import { WarningsBanner } from '../../components/WarningsBanner'
import { Card } from '../../components/ui/Card'
import { FigureMeter } from '../../components/ui/FigureMeter'
import { SideSplit } from '../../components/ui/SideSplit'
import { CopyPromptButton } from '../claude-prompts/CopyPromptButton'
import { HEALTH_KEYS, isIndependenceMetric, isInverse, moneyToGreen, zoneThresholds } from '../../domain/health'
import type { HealthKey, HealthReport, Zone } from '../../domain/types'
import { AboutMetrics } from './AboutMetrics'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonths, fmtNum, fmtPct } from '../../lib/formatters'
import { healthCardView } from '../../lib/healthCard'
import { unitSuffix } from '../../lib/metricText'
import { calculationWarnings } from '../../lib/snapshotSelectors'
import { useCan } from '../../lib/rights'
import { useHealthScore, useSnapshot } from '../../lib/useFinanceData'

/** What a page adds to a metric's card: the anchor, comparison rows, the owner link. */
export type CardExtras = (key: HealthKey) => Pick<StatusCardProps, 'id' | 'target' | 'rows' | 'link'>

/** Worst zone first; a metric without a zone goes last. */
const ZONE_RANK: Record<Zone, number> = { red: 0, amber: 1, green: 2, excellent: 3 }
const GROUPS: { title: string; zones: readonly (Zone | null)[] }[] = [
  { title: 'zones.amber', zones: ['red', 'amber'] },
  { title: 'modules.health.fine', zones: ['green', 'excellent'] },
  { title: 'modules.health.ungraded', zones: [null] },
]

/** The shown metrics, worst zone first; the catalog order within a zone. */
const sortedKeys = (health: HealthReport): HealthKey[] => {
  const rank = (key: HealthKey) => { const zone = health.metrics[key]!.zone; return zone ? ZONE_RANK[zone] : 4 }
  return [...HEALTH_KEYS].sort((a, b) => rank(a) - rank(b))
}

/**
 * The metrics by whether they need work, the worst first, and beside them how many are fine and the one to start with. Short labels
 * (`modules.health.label.*`); the full title and meaning are in the Claude question.
 */
export function HealthCards({ extras }: { extras: CardExtras }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const canEdit = useCan('edit')
  const health = useHealthScore().data
  const snapshot = useSnapshot().data
  if (!health || !snapshot) return null
  // real growth needs the inflation and its currency (no default): without them its card says where to set them
  const noInflation = snapshot.inflation === null
  const keys = sortedKeys(health)
  const metricOf = (key: HealthKey) => health.metrics[key]!
  // the sum missing to the green zone says more than the advice's percent or months
  const adviceFor = (key: HealthKey) => {
    const amount = moneyToGreen(snapshot, key)
    const goal = zoneThresholds(key)[1]
    return amount === null ? healthCardView(key, metricOf(key)).rec : t(`modules.health.gap.${key}`, { amount: fmt(amount), goal: key === 'emergency_months' ? fmtMonths(goal) : fmtPct(goal) })
  }
  const inGroup = (zones: readonly (Zone | null)[]) => keys.filter(key => zones.includes(metricOf(key).zone))
  const graded = keys.filter(key => metricOf(key).zone !== null).length
  const fine = inGroup(GROUPS[1].zones).length
  const weak = inGroup(GROUPS[0].zones)
  // the passive income share is a long road, not what to fix first
  const first = weak.find(key => !isIndependenceMetric(key)) ?? weak[0]
  const link = first && extras(first).link

  return (
    <>
      <WarningsBanner warnings={calculationWarnings(snapshot, ['capital', 'cashflow'])} />
      <Card>
        <SideSplit label={t('modules.health.summary')} side={<>
          {graded > 0 && <FigureMeter value={t('modules.health.fineFigure', { fine: fmtNum(fine, 0), total: fmtNum(graded, 0) })} label={t('modules.health.fineOf', { count: graded })} pct={fine / graded * 100} />}
          {first && <>
            <div className="side-split__block">
              <h2 className="side-split__title">{t('modules.health.startWith')}</h2>
              <p>{t(`modules.health.label.${first}`)}, {healthCardView(first, metricOf(first)).formattedValue}</p>
              <p>{adviceFor(first)}</p>
            </div>
            <CopyPromptButton metric={first} />
            {link && <Link to={link.to} className="link-accent status__link">{link.label}</Link>}
          </>}
          <AboutMetrics snapshot={snapshot} />
        </>}>
          {GROUPS.map(({ title, zones }) => inGroup(zones).length > 0 && <section key={title} className="health-group">
            <h2 className="panel-title">{t(title)}</h2>
            {inGroup(zones).map(key => {
              const metric = metricOf(key)
              return (
                <StatusCard
                  key={key}
                  label={t(`modules.health.label.${key}`)}
                  plain={t(`modules.health.plain.${key}`)}
                  value={healthCardView(key, metric).formattedValue}
                  zone={metric.zone}
                  ungraded={metric.zone === null && metric.value !== null ? t('modules.health.notYet') : undefined}
                  thresholds={zoneThresholds(key)}
                  inverse={isInverse(key)}
                  unit={unitSuffix(key)}
                  advice={adviceFor(key)}
                  promptKey={key}
                  about={key === 'emergency_months' ? t('modules.health.reserveNote') : undefined}
                  note={key === 'real_growth_yoy' && noInflation
                    ? <Trans i18nKey="modules.health.noInflation" components={{ params: <Link to="/settings/general" className="link-accent" /> }} />
                    : key === 'emergency_months' && canEdit && snapshot.answersDue ? t('modules.health.answersDue') : undefined}
                  {...extras(key)}
                />
              )
            })}
          </section>)}
        </SideSplit>
      </Card>
    </>
  )
}
