import { useTranslation } from 'react-i18next'
import { FactList } from '../../../components/cards/FactList'
import { ProgressTrack } from '../../../components/ui/ProgressTrack'
import { securedByMortgage, type PropertyEquity, type PropertyGain, type Valuation } from '../../../domain/realEstate'
import { fmtDay, fmtDayNumeric, fmtPct } from '../../../lib/formatters'
import { useMoney } from '../../../lib/privacy'
import { useSignedMoney } from './money'

interface PropertySummaryProps {
  latest: Valuation
  purchase: { price: number; date: string; currency: string }
  gain: PropertyGain | null
  /** The snapshot's side: the property's base value, its currency and date; null — no snapshot */
  base: { valueBase: number | null; currency: string; date: string } | null
  /** With a linked loan: the equity and the debt; null — none */
  equity: PropertyEquity | null
  /** The link to the loan on Loans (its first linked loan) */
  loanHref: string | null
  /** The purchase is a row here: no «How the equity grew» card names it */
  showPurchase: boolean
}

/** The property's latest value (a foreign one also in the snapshot's currency) and its change since purchase, beside the share the family owns, what is left on the loan and, without the equity card, the purchase. */
export function PropertySummary({ latest, purchase, gain, base, equity, loanHref, showPurchase }: PropertySummaryProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const signedMoney = useSignedMoney()
  const value = money(latest.value, latest.currency)
  const share = equity?.ltvPct == null ? null : 100 - equity.ltvPct
  const context = equity && securedByMortgage(equity.loans) ? 'mortgage' : undefined
  const rows = [
    ...(equity && base ? [{
      key: 'debt', label: t('modules.real_estate.facts.debt', { context }), value: equity.debtBase === null ? '—' : money(equity.debtBase, base.currency),
      note: <>
        {t('modules.real_estate.facts.debtOn', { date: fmtDay(base.date) })}
        {loanHref && <> <a className="link-accent" href={loanHref}>{equity.loans.length === 1 ? t('modules.real_estate.facts.openLoan') : equity.loans.map(l => l.name).join(', ')}</a></>}
      </>,
    }] : []),
    ...(showPurchase && Number.isFinite(purchase.price) ? [{ key: 'price', label: t('modules.real_estate.facts.price'), value: money(purchase.price, purchase.currency), note: purchase.date && fmtDayNumeric(purchase.date) }] : []),
  ]
  return (
    <div className="record-top">
      <div>
        <span className="figure-label">{t('modules.real_estate.facts.value', { year: latest.year })}</span>
        <div className="hl__value" role="region" tabIndex={0} aria-label={value}>{value}</div>
        {gain && <p>{gain.amount === 0 ? t('modules.real_estate.facts.unchanged')
          : [t('modules.real_estate.facts.since', { change: signedMoney(gain.amount, gain.currency) }), gain.percent !== null && fmtPct(gain.percent, { sign: true, preserveNonzero: true })].filter(Boolean).join(', ')}</p>}
        {base !== null && base.valueBase !== null && base.currency !== latest.currency && (
          <p className="note">{t('modules.real_estate.facts.atRate', { amount: money(base.valueBase, base.currency), date: fmtDayNumeric(base.date) })}</p>
        )}
      </div>
      {(share !== null || rows.length > 0) && (
        <div>
          {share !== null && (
            <div className="re-share">
              <div className="progress-label"><span>{t('modules.real_estate.facts.share')}</span><b>{fmtPct(share, { preserveNonzero: true })}</b></div>
              <ProgressTrack pct={share} label={t('modules.real_estate.facts.share')} valueText={fmtPct(share, { preserveNonzero: true })} />
            </div>
          )}
          {rows.length > 0 && <FactList rows={rows} />}
        </div>
      )}
    </div>
  )
}
