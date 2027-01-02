import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScheduleRow } from '../../../../domain/loans'
import { IconArrowBigDownLines } from '@tabler/icons-react'
import { fmtDayNumeric } from '../../../../lib/formatters'
import { useMoney } from '../../../../lib/privacy'
import { useWithCurrency } from '../../../../lib/withCurrency'

interface ScheduleProps {
  schedule: ScheduleRow[]
  /** Index of the current (nearest) row; -1 — the loan is paid off */
  currentIdx: number
  /** The loan's currency */
  currency: string
}

/** How many payments the near view lists */
const NEAR = 4

/**
 * The next payments (the last ones of a repaid loan) as lines: the day with its interest, the payment with what is left after it.
 * «Full schedule» opens every payment in place, the past ones and the principal column too, as a table over the whole width scrolled
 * to the next one; an early payment is marked with an icon. On a phone each row of the table groups the payment, its breakdown and the closing balance.
 */
export function Schedule({ schedule, currentIdx, currency }: ScheduleProps) {
  const { t } = useTranslation()
  const withCurrency = useWithCurrency()
  const titleId = useId()
  const [all, setAll] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const currentRowRef = useRef<HTMLTableRowElement>(null)
  const masked = useMoney()
  const money = (v: number) => masked(v, currency)

  useEffect(() => {
    const box = scrollRef.current
    const row = currentRowRef.current
    if (all && box && row) box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight / 2)
  }, [all, currentIdx])

  const paid = currentIdx === -1
  const near = paid ? schedule.slice(-NEAR) : schedule.slice(currentIdx, currentIdx + NEAR)
  const early = schedule.some(r => r.earlyPayment > 0)

  return (
    <section className={all ? 'admin-panel record-pair__wide' : 'admin-panel'} aria-labelledby={titleId}>
      <div className="panel-head">
        <h2 className="panel-title" id={titleId}>{t(all || schedule.length === 0 ? 'data.loans.schedule.title' : paid ? 'data.loans.schedule.recent' : 'data.loans.schedule.near')}</h2>
        {all && <span className="note">{withCurrency(t('data.loans.schedule.allRows', { count: schedule.length }), currency)}</span>}
        {schedule.length > 0 && <button type="button" className="link-accent ln-all" aria-expanded={all} onClick={() => setAll(a => !a)}>{t(all ? 'data.loans.schedule.less' : 'data.loans.schedule.all')}</button>}
      </div>
      {schedule.length === 0 ? <p className="empty">{t('data.loans.schedule.empty')}</p> : !all ? (
        <div className="admin-table-scroll">
          <table className="page-table ln-near">
            <thead><tr><th>{t('data.field.date')}</th><th className="num">{t('data.loans.schedule.payment')}</th><th className="num">{t('data.loans.schedule.interest')}</th><th className="num">{t('data.loans.schedule.left')}</th></tr></thead>
            <tbody>
              {near.map(row => (
                <tr key={row.rowNum}>
                  <td><time dateTime={row.date}>{fmtDayNumeric(row.date)}</time>{row.earlyPayment > 0 && <span className="note">{t('data.loans.schedule.withEarly', { amount: money(row.earlyPayment) })}</span>}</td>
                  <td className="num">{money(row.scheduledPayment)}</td>
                  <td className="num">{money(row.interest)}</td>
                  <td className="num">{money(row.closingBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-table-scroll admin-table-scroll--schedule" ref={scrollRef} role="region" aria-labelledby={titleId} tabIndex={0}>
          <table className="page-table ln-sched" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th className="ln-ph">№</th><th>{t('data.field.date')}</th>
                <th className="num ln-ph">{t('data.loans.schedule.payment')}</th>
                <th className="num ln-ph">{t('data.loans.schedule.principal')}</th>
                <th className="num">{t('data.loans.schedule.interest')}</th>
                {early && <th className="num ln-ph">{t('data.loans.schedule.early')}</th>}
                <th className="num">{t('data.loans.schedule.closing')}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {schedule.map(row => {
                const idx = row.rowNum - 1
                const isNext = idx === currentIdx
                const isPast = !paid && idx < currentIdx
                return (
                  <tr role="row" key={row.rowNum} ref={isNext ? currentRowRef : undefined} className={isNext ? 'is-current' : isPast ? 'is-past' : undefined} aria-current={isNext ? 'true' : undefined}>
                    <td role="cell" className="ln-ph">{row.rowNum}</td>
                    <td role="cell" className="ln-payment-date"><time dateTime={row.date}>{fmtDayNumeric(row.date)}</time></td>
                    <td role="cell" className="num ln-payment-amount" data-label={t('data.loans.schedule.payment')}>{money(row.scheduledPayment)}</td>
                    <td role="cell" className="num ln-payment-detail ln-payment-principal" data-label={t('data.loans.schedule.principal')}>{money(row.principalPart)}</td>
                    <td role="cell" className="num ln-payment-detail" data-label={t('data.loans.schedule.interest')}>{money(row.interest)}</td>
                    {early && <td role="cell" className={`num ln-payment-detail${row.earlyPayment > 0 ? '' : ' ln-payment-empty'}`} data-label={t('data.loans.schedule.early')}>
                      {row.earlyPayment > 0
                        ? <span className="early-mark"><IconArrowBigDownLines size={14} stroke={2} aria-hidden="true" />{money(row.earlyPayment)}</span>
                        : '—'}
                    </td>}
                    <td role="cell" className="num ln-payment-detail ln-payment-balance" data-label={t('data.loans.schedule.balanceAfter')}>{money(row.closingBalance)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
