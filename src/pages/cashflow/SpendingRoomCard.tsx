import { useTranslation } from 'react-i18next'
import { useChartFrame } from '../../components/charts/useChartFrame'
import type { PeriodFlows } from '../../domain/cashflowPeriod'
import type { SpendingRoom } from '../../domain/spendingRoom'
import { fmtMonthName, fmtMonthShort } from '../../lib/formatters'
import { usePrivacy } from '../../lib/privacy'
import '../../styles/progress-track.css'

const R = 'cashflowPage.room'
/** A figure's character and the space after a label, in text-sized units: what a label takes on the bar */
const CHAR = 7.2, GAP = 6

interface SpendingRoomCardProps {
  room: SpendingRoom
  /** The page's period: its average month is marked on the bar; null — all time, which is the usual */
  period: { months: string[]; flows: PeriodFlows } | null
  fmt: (v: number) => string
}

/**
 * "How much you can spend a month" as one bar: the average income cut into the loans, the goals and the rest, which is the
 * amount. Two marks on the rest: what the period's average month spent and what is usually spent; past the income a thin
 * tail runs to them. A label with no room of its own stays in the bar's words for a screen reader.
 */
export function SpendingRoomCard({ room: r, period, fmt }: SpendingRoomCardProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const { ref, width: W } = useChartFrame<HTMLDivElement>(400)
  // of the whole figures on the screen, so that they add up to the amount
  const [income, loans, goals, living] = [r.income, r.loans, r.goals, Math.max(0, r.living)].map(Math.round)
  const room = Math.max(0, income - loans - goals), start = loans + goals
  const spent = period && Math.max(0, Math.round(period.flows.perMonth.expense - period.flows.loans / period.flows.months))
  const first = period?.months[0] ?? '', last = period?.months.at(-1) ?? ''
  const name = first === last ? last && fmtMonthName(last) : `${fmtMonthShort(first)}–${fmtMonthShort(last)}`

  const whole = Math.max(income, start + living, start + (spent ?? 0))
  const pct = (v: number) => (v / whole) * 100
  const parts = [
    { key: 'loans', from: 0, to: Math.min(loans, income) },
    { key: 'goals', from: Math.min(loans, income), to: Math.min(start, income) },
    { key: 'room', from: Math.min(start, income), to: income },
    { key: 'over', from: income, to: whole },
  ].filter(p => p.to > p.from)

  // a mark's label ends at the mark, and stays within the bar
  const size = (text: string) => text.length * CHAR + GAP
  const markLabel = (at: number, label: string, text = '') => Math.min(Math.max(0, size(text) - size(label), pct(at) / 100 * W - size(label)), W - size(label))
  const usualAt = markLabel(start + living, fmt(living))
  const goalsAt = pct(loans) / 100 * W
  const goalsFit = goals > 0 && goalsAt + size(fmt(goals)) <= usualAt
  const loansFit = loans > 0 && size(fmt(loans)) <= (goals > 0 ? goalsAt : usualAt)

  const words = [
    t(`${R}.describe`, { income: fmt(income), loans: fmt(loans), goals: fmt(goals), room: fmt(room) }),
    t(living > room ? `${R}.usuallyOver` : `${R}.usuallyWithin`, { spent: fmt(living), amount: fmt(Math.abs(room - living)) }),
    ...(spent === null ? [] : [t('common.labelValue', { label: name, value: `${fmt(spent)}.` })]),
    ...(r.overdue.length ? [t(`${R}.without`, { count: r.overdue.length, names: r.overdue.join(', ') })] : []),
  ].join(' ')
  const label = (at: number, text: string, amount: string, end = false) => (
    <span className={end ? 'room-bar__label room-bar__label--end' : 'room-bar__label'} style={end ? { right: `${100 - (at + size(amount)) / W * 100}%` } : { left: `${at / W * 100}%` }}>
      {text}<strong>{amount}</strong>
    </span>
  )
  return (
    <section className="card card--p cf-room" aria-labelledby="cf-room">
      <h2 className="panel-title" id="cf-room">{t(`${R}.title`)}</h2>
      {income <= 0 ? <p>{t(`${R}.noIncome`)}</p> : <>
        <div className="cf-over"><strong>{fmt(room)}</strong>{room > 0 && <span>{t(`${R}.week`, { amount: fmt(r.perWeek) })}</span>}</div>
        <div ref={ref} className="room-bar" role="img" aria-label={words}>
          {spent !== null && !hidden && <div className="room-bar__labels">{label(markLabel(start + spent, fmt(spent), name), name, fmt(spent), true)}</div>}
          <div className={hidden ? 'room-bar__track room-bar__track--hidden' : 'room-bar__track'}>
            {!hidden && <>
              {parts.map(p => <i key={p.key} className={`room-bar__${p.key}`} style={{ left: `${pct(p.from)}%`, width: `${pct(p.to - p.from)}%` }} />)}
              {[...(spent === null ? [] : [spent]), living].map((v, i) => <b key={i} className="bar-tick" style={{ left: `${pct(start + v)}%` }} />)}
            </>}
          </div>
          {!hidden && <div className="room-bar__labels">
            {loansFit && label(0, t(`${R}.loans`), fmt(loans))}
            {goalsFit && label(goalsAt, t(`${R}.goals`), fmt(goals))}
            {label(usualAt, t(`${R}.usually`), fmt(living), true)}
          </div>}
        </div>
      </>}
    </section>
  )
}
