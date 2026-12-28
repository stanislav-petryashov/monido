import { useId, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { monthOf, monthsBetween } from '../../../../domain/dates'
import { repaidShare, type EarlyPaymentsEffect, type LoanEarlyPayment } from '../../../../domain/loans'
import { fmtDayNumeric, fmtPct, fmtSpan } from '../../../../lib/formatters'
import { useMoney } from '../../../../lib/privacy'
import { yearOf } from './money'

interface LoanTimelineProps {
  currency: string
  principal: number
  /** Owed today; 0 once repaid, the principal before the issue */
  owed: number
  /** The issue, today and the last payment (the day it was repaid for a repaid loan), 'YYYY-MM-DD' */
  issue: string
  today: string
  end: string
  payments: LoanEarlyPayment[]
  /** What the early payments did; null — none */
  effect: EarlyPaymentsEffect | null
}

/** Two marks nearer than this share of the bar put their labels on two lines: together they take about half of a phone's bar */
const NEAR = 52

const Mark = ({ name, date, className = '', style }: { name: string; date: string; className?: string; style?: CSSProperties }) =>
  <span className={`ln-time__label ${className}`} style={style}>{name}<b className="num">{fmtDayNumeric(date)}</b></span>

/**
 * «The loan's term»: one bar from the issue to the last payment, what has passed in violet with a dot per early payment,
 * what is left in the track's grey and what the early payments cut off hatched; under it the same parts as rows with
 * their length, money and share of the principal. Amounts are masked in privacy mode; the bar stays.
 */
export function LoanTimeline({ currency, principal, owed, issue, today, end, payments, effect }: LoanTimelineProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const money = (v: number) => masked(v, currency)
  const titleId = useId()
  const cut = effect && effect.monthsSaved > 0 ? effect : null
  const from = yearOf(issue), until = yearOf(cut ? cut.lastWithout : end)
  const at = (date: string) => Math.min(100, Math.max(0, ((yearOf(date) - from) / (until - from || 1)) * 100))
  const ended = today >= end
  const now = ended ? at(end) : at(today), last = at(end)
  const span = (a: string, b: string) => fmtSpan(Math.max(0, monthsBetween(monthOf(a), monthOf(b))))
  const passed = span(issue, ended ? end : today < issue ? issue : today), left = span(today < issue ? issue : today, end)
  const running = today >= issue && !ended
  const near = running && last - now < NEAR
  /** A mark's label beside it, on the side with more room */
  const beside = (x: number) => (x > 50 ? { right: `${100 - x}%` } : { left: `${x}%` })
  const T = 'data.loans.term'
  const endName = t(cut ? `${T}.without` : ended ? `${T}.repaid` : `${T}.last`)
  const share = repaidShare(owed, principal)
  const rows: { tone: string; text: string; value: string; share?: number | null }[] = [
    today >= issue && { tone: 'passed', text: t(`${T}.passed`, { span: passed }), value: t(`${T}.ofPrincipal`, { amount: money(principal - owed), principal: money(principal) }), share },
    !ended && { tone: 'left', text: t(`${T}.left`, { span: left }), value: t(`${T}.ofDebt`, { amount: money(owed) }), share: share ? 100 - share : null },
    cut && { tone: 'cut', text: t(`${T}.cut`, { span: fmtSpan(cut.monthsSaved) }), value: t(`${T}.ofInterest`, { amount: money(cut.interestSaved) }) },
    effect && { tone: 'early', text: t(`${T}.early`, { count: payments.length }), value: money(effect.total) },
  ].filter(r => !!r)
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <div className="card-hd--row acc-card__hd">
        <h2 className="card-hd" id={titleId}>{t('data.loans.term.title')}</h2>
        <span className="acc-card__meta">{t('data.loans.term.meta')}</span>
      </div>
      <div className={near && cut ? 'ln-time ln-time--near' : 'ln-time'} aria-hidden="true">
        {running && <Mark name={t(`${T}.today`)} date={today} className="ln-time__label--now" style={beside(now)} />}
        {cut && <Mark name={t(`${T}.last`)} date={end} className="ln-time__label--last" style={beside(last)} />}
        <div className="ln-time__bar">
          <i className="ln-time__passed" style={{ width: `${now}%` }} />
          <i className="ln-time__left" style={{ width: `${last - now}%` }} />
          {cut && <i className="ln-time__cut" style={{ width: `${100 - last}%` }} />}
          {payments.map(p => <i key={p.rowid} className="ln-time__dot" style={{ left: `${at(String(p.payment_date).slice(0, 10))}%` }} />)}
          {running && <i className="ln-time__tick ln-time__tick--now" style={{ left: `${now}%` }} />}
          {cut && <i className="ln-time__tick" style={{ left: `${last}%` }} />}
        </div>
        <div className="ln-time__ends">
          <Mark name={t(`${T}.issued`)} date={issue} />
          <Mark name={endName} date={cut ? cut.lastWithout : end} className="ln-time__label--end" />
        </div>
      </div>
      <dl className="ln-time__rows">
        {rows.map(r => <div key={r.tone}><dt><i className={`ln-time__mark ln-time__mark--${r.tone}`} />{r.text}</dt><dd className="num">{r.value}{r.share != null && <>{' '}<span className="ln-time__share">{fmtPct(r.share)}</span></>}</dd></div>)}
      </dl>
    </section>
  )
}
