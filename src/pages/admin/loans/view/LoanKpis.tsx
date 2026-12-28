import { RecordKpis } from '../../../../components/cards/RecordKpis'
import { useTranslation } from 'react-i18next'
import type { EarlyPaymentsEffect, ScheduleSummary } from '../../../../domain/loans'
import { fmtDayNumeric, fmtMonths } from '../../../../lib/formatters'
import { useMoney } from '../../../../lib/privacy'

interface LoanKpisProps {
  currency: string
  /** Owed today (balanceToday); for a loan not issued yet its principal */
  balance: number
  notIssued: boolean
  /** Repaid — by its schedule or closed: the strip answers what it cost */
  repaidOn: string | null
  repaid: boolean
  /** Today, 'YYYY-MM-DD' */
  today: string
  /** The installment the balance is after; null — none yet */
  paidOn: string | null
  /** The next installment; null — none left */
  next: { date: string; payment: number; interest: number } | null
  summary: ScheduleSummary
  /** What the early payments did, for a repaid loan; null — none */
  effect: EarlyPaymentsEffect | null
}

/**
 * The KPI strip under the loan's head — the balance today, the monthly payment with its interest, the last payment with
 * the payments left, the interest still to pay with the total to pay; for a repaid loan the balance 0, the total paid and how
 * much earlier it was repaid — then the schedule's disclaimer.
 */
export function LoanKpis({ currency, balance, notIssued, repaidOn, repaid, today, paidOn, next, summary, effect }: LoanKpisProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const money = (v: number) => masked(v, currency)
  const cells = repaid ? [
    { key: 'balance', label: t('data.loans.kpi.balance'), value: money(0), meta: repaidOn ? t('data.loans.kpi.repaidOn', { date: fmtDayNumeric(repaidOn) }) : null },
    { key: 'payment', label: t('data.loans.kpi.paymentNone'), value: '—', meta: t('data.loans.kpi.noneLeft') },
    { key: 'paid', label: t('data.loans.kpi.totalPaid'), value: money(summary.totalPaid), meta: t('data.loans.kpi.ofInterest', { amount: money(summary.overpayment) }) },
    effect
      ? { key: 'earlier', label: t('data.loans.kpi.earlier'), value: fmtMonths(effect.monthsSaved), meta: t('data.loans.kpi.scheduledUntil', { date: fmtDayNumeric(effect.lastWithout) }) }
      : { key: 'last', label: t('data.loans.kpi.last'), value: fmtDayNumeric(summary.lastPayment), meta: null },
  ] : [
    {
      key: 'balance', label: notIssued ? t('data.loans.balanceAtIssue') : t('data.loans.kpi.balanceOn', { date: fmtDayNumeric(today) }), value: money(balance),
      meta: paidOn && t('data.loans.kpi.afterPayment', { date: fmtDayNumeric(paidOn) }),
    },
    {
      key: 'payment', label: t('data.loans.kpi.payment'), value: next ? masked(next.payment, currency) : '—',
      meta: next ? t('data.loans.kpi.paymentMeta', { date: fmtDayNumeric(next.date), interest: masked(next.interest, currency) }) : null,
    },
    { key: 'last', label: t('data.loans.kpi.last'), value: fmtDayNumeric(summary.lastPayment), meta: t('data.loans.kpi.left', { count: summary.paymentsLeft }) },
    { key: 'interest', label: t('data.loans.kpi.interest'), value: money(summary.interestLeft), meta: t('data.loans.kpi.toPay', { amount: money(summary.toPay) }) },
  ]
  return (
    <>
      <RecordKpis label={t('data.loans.kpi.figures')} cells={cells} className="ln-kpis" />
      <p className="ln-calc">{t('modules.loans.calculatedNote')}</p>
    </>
  )
}
