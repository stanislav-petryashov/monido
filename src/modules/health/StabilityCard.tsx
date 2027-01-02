import { IconCreditCard, IconShieldCheck, IconTrendingUp, type TablerIcon } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '../../components/ui/Avatar'
import { Card } from '../../components/ui/Card'
import { Link } from '../../components/ui/Link'
import { levelWithPrices } from '../../domain/health'
import type { HealthKey, HealthReport, Zone } from '../../domain/types'
import { fmtMonths, fmtNum, fmtPct } from '../../lib/formatters'
import { ZONE_COLOR, zoneTitle } from '../../lib/metricText'
import { useHealthScore } from '../../lib/useFinanceData'

const WORST_FIRST: readonly Zone[] = ['red', 'amber', 'green', 'excellent']

/** The stability metrics as the questions a family asks; each metric answers one */
const QUESTIONS = [
  { key: 'reserve', metrics: ['emergency_months'], icon: IconShieldCheck },
  { key: 'debts', metrics: ['debt_payment_ratio', 'debt_to_asset', 'avg_debt_rate', 'consumer_debt_months'], icon: IconCreditCard },
  { key: 'growth', metrics: ['savings_rate', 'real_growth_yoy'], icon: IconTrendingUp },
] as const satisfies readonly { key: string; metrics: readonly HealthKey[]; icon: TablerIcon }[]

type Found = { key: HealthKey; zone: Zone; value: number }
const known = (health: HealthReport, keys: readonly HealthKey[]): Found[] => keys.flatMap(key => {
  const metric = health.metrics[key]
  return metric?.zone && metric.value !== null ? [{ key, zone: metric.zone, value: metric.value }] : []
})

/**
 * The health module's card on Overview: three questions (is there a reserve, do the debts weigh, does the money grow), each
 * with the figure of the metric that decided it (the worst zone's; the first of equals) and that zone. The other figures are
 * said to a screen reader and stand on the page the link leads to. A question without data says so.
 */
export function StabilityCard() {
  const { t } = useTranslation()
  const health = useHealthScore().data
  const title = t('modules.health.route')
  const Q = 'modules.health.question'
  const F = 'modules.health.figure'
  if (!health || QUESTIONS.every(q => !known(health, q.metrics).length)) {
    return (
      <Card className="card--p">
        <h2 className="panel-title">{title}</h2>
        <p className="empty">{t('modules.health.noData')}</p>
      </Card>
    )
  }
  // what decided the answer, as one figure
  const figure = ({ key, value }: Found): string => {
    if (key === 'emergency_months') return reserve(value)
    if (key === 'consumer_debt_months') return fmtNum(value) + t('units.health.monthsOfIncome')
    if (key === 'real_growth_yoy') return levelWithPrices(value) ? t(`${F}.levelPrices`) : t(value < 0 ? `${F}.underPrices` : `${F}.overPrices`, { value: fmtPct(value, { sign: true }) })
    return t(`${F}.${key === 'debt_to_asset' ? 'debts' : key === 'avg_debt_rate' ? 'aYear' : 'ofIncome'}`, { value: fmtPct(value, { preserveNonzero: true }) })
  }
  const reserve = (value: number) => (value > 0 && value < 0.05 ? t('units.months', { count: 0, value: `<${fmtNum(0.1)}` }) : fmtMonths(value))
  const sentence = ({ key, zone, value }: Found, decides: boolean): string | null => {
    if (key === 'emergency_months') return t(`${Q}.lasts`, { value: reserve(value) })
    if (key === 'savings_rate') return value < 0 ? t(`${Q}.overspent`) : t(`${Q}.saving`, { value: fmtPct(value) })
    if (key === 'real_growth_yoy') return levelWithPrices(value) ? t(`${Q}.levelPrices`) : t(value < 0 ? `${Q}.behindPrices` : `${Q}.aheadOfPrices`, { value: fmtPct(Math.abs(value)) })
    // told only when it decides the answer or drags it down: the other three already say how heavy the debts are
    if (key === 'consumer_debt_months') return decides || zone === 'red' || zone === 'amber' ? t(`${Q}.consumer`, { value: fmtMonths(value) }) : null
    return t(`${Q}.${key}`, { value: fmtPct(value, { preserveNonzero: true }) })
  }
  return (
    <Card className="card--p">
      <div className="panel-head"><h2 className="panel-title">{title}</h2><Link to="/health" className="link-quiet note">{t('modules.health.all')}</Link></div>
      <div className="row-list">
        {QUESTIONS.map(({ key, metrics, icon }) => {
          const found = known(health, metrics)
          const zone = WORST_FIRST.find(z => found.some(m => m.zone === z)) ?? null
          const deciding = found.find(m => m.zone === zone)
          const noDebts = key === 'debts' && health.metrics.debt_to_asset?.value === 0
          return (
            <section key={key} className="row-list__row">
              <Avatar icon={icon} color={zone === 'red' ? 'error' : zone === 'amber' ? 'warning' : 'primary'} size="md" />
              <div className="row-list__text">
                <h3>{t(`${Q}.${key}`)}</h3>
                <p className="sr-only">{noDebts ? t(`${Q}.noDebts`) : found.map(m => sentence(m, m === deciding)).filter(Boolean).join(' ')}</p>
              </div>
              <p className="row-list__value">
                {deciding && <span aria-hidden="true">{noDebts ? t(`${F}.none`) : figure(deciding)}</span>}
                <span className="note" style={zone ? { color: `var(--${ZONE_COLOR[zone]}-text)` } : undefined}>{zone ? zoneTitle(zone) : t('common.noData')}</span>
              </p>
            </section>
          )
        })}
      </div>
    </Card>
  )
}
