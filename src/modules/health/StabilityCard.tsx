import { IconCreditCard, IconShieldCheck, IconTrendingUp, type TablerIcon } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { ZoneChip } from '../../components/cards/ZoneChip'
import { Avatar } from '../../components/ui/Avatar'
import { Card } from '../../components/ui/Card'
import { Link } from '../../components/ui/Link'
import type { HealthKey, HealthReport, Zone } from '../../domain/types'
import { fmtMonths, fmtNum, fmtPct } from '../../lib/formatters'
import { useHealthScore } from '../../lib/useFinanceData'

const WORST_FIRST: readonly Zone[] = ['red', 'amber', 'green', 'excellent']

/** The stability metrics as the questions a family asks; each metric answers one */
const QUESTIONS = [
  { key: 'reserve', metrics: ['emergency_months'], icon: IconShieldCheck },
  { key: 'debts', metrics: ['debt_payment_ratio', 'debt_to_asset', 'avg_debt_rate', 'consumer_debt_months'], icon: IconCreditCard },
  { key: 'growth', metrics: ['savings_rate', 'real_growth_yoy'], icon: IconTrendingUp },
] as const satisfies readonly { key: string; metrics: readonly HealthKey[]; icon: TablerIcon }[]

const known = (health: HealthReport, keys: readonly HealthKey[]) => keys.flatMap(key => {
  const metric = health.metrics[key]
  return metric?.zone && metric.value !== null ? [{ key, zone: metric.zone, value: metric.value }] : []
})

/**
 * The health module's card on Overview: three questions (is there a reserve, do the debts weigh, does the money grow), each
 * with the worst zone of its metrics and their figures in words; the reserve in months is its large figure. A question
 * without data says so; the link leads to every metric.
 */
export function StabilityCard() {
  const { t } = useTranslation()
  const health = useHealthScore().data
  const title = t('modules.health.route')
  const Q = 'modules.health.question'
  if (!health || QUESTIONS.every(q => !known(health, q.metrics).length)) {
    return (
      <Card className="card--p">
        <h2 className="overview__title">{title}</h2>
        <p className="empty">{t('modules.health.noData')}</p>
      </Card>
    )
  }
  const sentence = ({ key, zone, value }: { key: HealthKey; zone: Zone; value: number }): string | null => {
    if (key === 'savings_rate') return value < 0 ? t(`${Q}.overspent`) : t(`${Q}.saving`, { value: fmtPct(value) })
    if (key === 'real_growth_yoy') return t(value < 0 ? `${Q}.behindPrices` : `${Q}.aheadOfPrices`, { value: fmtPct(Math.abs(value)) })
    // told only when it is what drags the answer down: the other three already say how heavy the debts are
    if (key === 'consumer_debt_months') return zone === 'red' || zone === 'amber' ? t(`${Q}.consumer`, { value: fmtMonths(value) }) : null
    return t(`${Q}.${key}`, { value: fmtPct(value, { preserveNonzero: true }) })
  }
  return (
    <Card className="card--p">
      <div className="overview__head"><h2 className="overview__title">{title}</h2><Link to="/health" className="link-quiet note">{t('modules.health.all')}</Link></div>
      <div className="row-list">
        {QUESTIONS.map(({ key, metrics, icon }) => {
          const found = known(health, metrics)
          const zone = WORST_FIRST.find(z => found.some(m => m.zone === z)) ?? null
          const noDebts = key === 'debts' && health.metrics.debt_to_asset?.value === 0
          return (
            <section key={key} className="row-list__row">
              <Avatar icon={icon} color={zone === 'red' ? 'error' : zone === 'amber' ? 'warning' : 'primary'} size="md" />
              <div className="row-list__text">
                <h3>{t(`${Q}.${key}`)}</h3>
                {key === 'reserve' ? found.map(m => (
                  <p key={m.key} className="note"><strong>{m.value > 0 && m.value < 0.05 ? t('units.months', { count: 0, value: `<${fmtNum(0.1)}` }) : fmtMonths(m.value)}</strong> {t(`${Q}.withoutIncome`)}</p>
                )) : <p className="note">{noDebts ? t(`${Q}.noDebts`) : found.map(sentence).filter(Boolean).join(' ')}</p>}
              </div>
              <ZoneChip zone={zone} />
            </section>
          )
        })}
      </div>
    </Card>
  )
}
