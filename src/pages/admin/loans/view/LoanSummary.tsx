import { useTranslation } from 'react-i18next'
import { FactList } from '../../../../components/cards/FactList'
import { ProgressTrack } from '../../../../components/ui/ProgressTrack'
import { repaidShare, type EarlyPaymentsEffect, type ScheduleSummary } from '../../../../domain/loans'
import { fmtDay, fmtDayNumeric, fmtPct, fmtSpan } from '../../../../lib/formatters'
import { useMoney } from '../../../../lib/privacy'

interface LoanSummaryProps {
  currency: string
  principal: number
  /** Owed today (balanceToday); for a loan not issued yet its principal */
  balance: number
  notIssued: boolean
  /** Repaid by its schedule, or closed */
  repaid: boolean
  /** The day it was repaid; null: not repaid, or no day is stored */
  repaidOn: string | null
  /** Today, 'YYYY-MM-DD' */
  today: string
  /** The next installment; null — none left */
  next: { date: string; payment: number } | null
  summary: ScheduleSummary
  /** What the early payments did; null — none */
  effect: EarlyPaymentsEffect | null
}

/**
 * The loan in one card: the share repaid as the figure and its bar with what the early payments cut off, beside what is
 * left, the payment, the last payment and the interest ahead; a repaid loan gives what it cost, one not issued yet its amount. Then the schedule's disclaimer.
 */
export function LoanSummary({ currency, principal, balance, notIssued, repaid, repaidOn, today, next, summary, effect }: LoanSummaryProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const money = (v: number) => masked(v, currency)
  const S = 'data.loans.summary'
  const share = notIssued ? null : repaid ? 100 : repaidShare(balance, principal)
  const pct = share === null ? '' : fmtPct(share, { digits: 0 })
  const figure = share === null ? money(balance) : pct
  const months = effect && effect.monthsSaved > 0 ? fmtSpan(effect.monthsSaved) : null
  // under half a unit of money: rounding, not a saving
  const interest = effect && effect.interestSaved >= 0.5 ? money(effect.interestSaved) : null
  const cut = months && interest ? t(`${S}.cut`, { span: months, amount: interest }) : months ? t(`${S}.cutTerm`, { span: months }) : interest && t(`${S}.cutInterest`, { amount: interest })
  const balanceRow = { key: 'balance', label: t('data.loans.kpi.balanceOn', { date: fmtDay(today) }), value: money(balance) }
  const rows = repaid ? [
    { key: 'paid', label: t('data.loans.kpi.totalPaid'), value: money(summary.totalPaid), note: t('data.loans.kpi.ofInterest', { amount: money(summary.overpayment) }) },
  ] : [
    ...(share === null ? [] : [balanceRow]),
    { key: 'payment', label: t('data.loans.kpi.payment'), value: next ? money(next.payment) : '—', note: next && t('data.loans.schedule.next', { date: fmtDayNumeric(next.date) }) },
    { key: 'last', label: t('data.loans.kpi.last'), value: fmtDayNumeric(summary.lastPayment), note: t('data.loans.kpi.left', { count: summary.paymentsLeft }) },
    { key: 'interest', label: t('data.loans.kpi.interest'), value: money(summary.interestLeft) },
  ]
  return (
    <>
      <div className="record-top">
        <div>
          {share === null && <span className="figure-label">{notIssued ? t('data.loans.balanceAtIssue') : balanceRow.label}</span>}
          <div className="hl__value" role="region" tabIndex={0} aria-label={figure}>{figure}</div>
          {share !== null && (
            <div className="ln-repaid">
              <span className="note">{repaid ? repaidOn && t('data.loans.kpi.repaidOn', { date: fmtDayNumeric(repaidOn) }) : t(`${S}.of`, { amount: money(principal - balance), principal: money(principal) })}</span>
              <ProgressTrack size="tall" pct={share} label={t(`${S}.share`)} valueText={pct} />
            </div>
          )}
          {cut && <p>{cut}</p>}
        </div>
        <FactList rows={rows} />
      </div>
      <p className="note">{t('modules.loans.calculatedNote')}</p>
    </>
  )
}
