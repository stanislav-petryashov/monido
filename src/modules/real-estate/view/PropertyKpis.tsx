import { RecordKpis } from '../../../components/cards/RecordKpis'
import { useTranslation } from 'react-i18next'
import { securedByMortgage, type PropertyEquity, type PropertyGain, type Valuation } from '../../../domain/realEstate'
import { fmtDayNumeric, fmtPct } from '../../../lib/formatters'
import { useMoney } from '../../../lib/privacy'
import { useSignedMoney } from './money'

interface PropertyKpisProps {
  latest: Valuation
  purchase: { price: number; date: string; currency: string }
  gain: PropertyGain | null
  /** The snapshot's side: the property's base value, its currency and date; null — no snapshot */
  base: { valueBase: number | null; currency: string; date: string } | null
  /** With a linked loan: the equity and the debt; null — none */
  equity: PropertyEquity | null
  /** The link to the loan on Loans (its first linked loan) */
  loanHref: string | null
}

/**
 * The KPI strip under the property's head — the value (a foreign one also in the snapshot's currency at its rate), the
 * change since purchase with % of the price, the average per year — and, with a linked loan, the equity row: equity,
 * the debt with the loan as a link, and what the value is made of (equity and loan). While the value is still the price,
 * the zeros go: the value says so and stands in the equity row.
 */
export function PropertyKpis({ latest, purchase, gain, base, equity, loanHref }: PropertyKpisProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const signedMoney = useSignedMoney()
  const foreign = base !== null && base.valueBase !== null && base.currency !== latest.currency
  const bought = Number(purchase.date.slice(0, 4))
  // the price it was bought for: nothing to say about a gain
  const flat = gain?.amount === 0
  const atRate = foreign && t('modules.real_estate.kpi.atRate', { amount: money(base.valueBase!, base.currency), date: fmtDayNumeric(base.date) })
  const value = {
    key: 'value', label: t('modules.real_estate.kpi.value'), value: money(latest.value, latest.currency),
    meta: flat ? [atRate, t('modules.real_estate.kpi.unchanged')].filter(Boolean).join('; ') : atRate || t('modules.real_estate.valuationOf', { year: latest.year }),
  }
  const cells = [
    value,
    ...(gain && !flat ? [{
      key: 'gain', label: t('modules.real_estate.kpi.since'), value: signedMoney(gain.amount, gain.currency),
      meta: gain.percent === null ? null : t('modules.real_estate.kpi.ofPrice', { pct: fmtPct(gain.percent, { sign: true }), price: money(purchase.price, purchase.currency) }),
    }] : []),
    ...(gain?.perYear != null && !flat ? [{
      key: 'year', label: t('modules.real_estate.kpi.perYear'), value: signedMoney(gain.perYear, gain.currency),
      meta: t('modules.real_estate.kpi.overYears', { count: latest.year - bought, from: bought, to: latest.year }),
    }] : []),
  ]
  const ltv = equity?.ltvPct ?? null
  const loan = equity?.loans[0]
  /** «Mortgage» when every linked loan is one, else «Loan» */
  const context = equity && securedByMortgage(equity.loans) ? 'mortgage' : undefined
  const joined = flat && equity !== null && base !== null && loan !== undefined
  return (
    <>
      {!joined && <RecordKpis label={t('modules.real_estate.kpi.figures')} cells={cells} className={cells.length === 3 ? 'kpis--three' : ''} />}
      {equity && base && loan && (
        <dl className={joined ? 'kpis kpis--facts kpis--three re-eq re-eq--flat' : 'kpis kpis--facts re-eq'} aria-label={t('modules.real_estate.eq.figures')}>
          {joined && (
            <div className="kpi">
              <dt className="figure-label">{value.label}</dt>
              <dd className="kpi__value num">{value.value}</dd>
              <dd className="kpi__meta">{value.meta}</dd>
            </div>
          )}
          <div className="kpi">
            <dt className="figure-label">{t('modules.real_estate.eq.equity')}</dt>
            <dd className="kpi__value num">{equity.equityBase === null ? '—' : money(equity.equityBase, base.currency)}</dd>
            <dd className="kpi__meta">{t('modules.real_estate.eq.equityMeta', { date: fmtDayNumeric(base.date), context })}</dd>
          </div>
          <div className="kpi">
            <dt className="figure-label">{t('modules.real_estate.eq.debt', { context })}</dt>
            <dd className="kpi__value num">{equity.debtBase === null ? '—' : money(equity.debtBase, base.currency)}</dd>
            <dd className="kpi__meta">
              {loanHref ? <a className="link-accent" href={loanHref}>{equity.loans.length === 1 ? t('modules.real_estate.eq.openLoan') : equity.loans.map(l => l.name).join(', ')}</a> : equity.loans.map(l => l.name).join(', ')}
            </dd>
          </div>
          {ltv !== null && equity.valueBase !== null && (
            <div className="kpi re-eq__bar">
              <dt className={joined ? 'sr-only' : 'figure-label'}>{t('modules.real_estate.eq.madeOf', { value: money(equity.valueBase, base.currency) })}</dt>
              <dd className="re-track re-track--tall" role="img" aria-label={t('modules.real_estate.eq.barLabel', { equity: fmtPct(100 - ltv), loan: fmtPct(ltv), context })}>
                <i className="asset-tone--re" style={{ width: `${Math.max(0, 100 - ltv)}%` }} />
                <i className="re-debt" style={{ width: `${Math.min(100, ltv)}%` }} />
              </dd>
              <dd className="kpi__meta re-eq__key">
                <span><i className="asset-swatch asset-tone--re" aria-hidden="true" />{t('modules.real_estate.eq.equityShare', { pct: fmtPct(100 - ltv) })}</span>
                <span><i className="asset-swatch re-debt" aria-hidden="true" />{t('modules.real_estate.eq.loanShare', { pct: fmtPct(ltv), context })}</span>
              </dd>
            </div>
          )}
        </dl>
      )}
    </>
  )
}
