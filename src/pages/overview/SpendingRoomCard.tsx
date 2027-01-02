import { useTranslation } from 'react-i18next'
import { useChartFrame } from '../../components/charts/useChartFrame'
import { cashflowPeriodView } from '../../domain/cashflowPeriod'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { shareOut, spendingRoom } from '../../domain/spendingRoom'
import type { FinanceSnapshot } from '../../domain/types'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonthName } from '../../lib/formatters'
import { ownerName } from '../../lib/ownerName'
import { usePrivacy } from '../../lib/privacy'
import '../../styles/progress-track.css'

const R = 'cashflowPage.room'
/** A figure's character and the space after a label, in text-sized units: what a label takes on the bar */
const CHAR = 8.4, GAP = 12

/**
 * "How much the family can spend a month" as one bar: the average income cut into the loans, the goals and the rest, which is the
 * amount. Two marks on the rest: what the last closed month spent and what is usually spent; past the income a thin
 * tail runs to them. Under it the amount shared out between the people by what each usually spends: a share stands beside
 * the average it is measured against, and whoever pays for everyone's food gets the more for it. A label with no room of its own stays in the bar's words for a screen reader.
 */
export function SpendingRoomCard({ snapshot, owner }: { snapshot: FinanceSnapshot; owner: string | null }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const { hidden } = usePrivacy()
  const { ref, width: W } = useChartFrame<HTMLDivElement>(400)
  const r = spendingRoom(snapshot)
  if (!r) return null
  // of the whole figures on the screen, so that they add up to the amount
  const [income, loans, goals, living] = [r.income, r.loans, r.goals, Math.max(0, r.living)].map(Math.round)
  const room = Math.max(0, income - loans - goals), start = loans + goals
  // null — an amount of the month has no exchange rate
  const last = cashflowPeriodView(snapshot, 'month', null)
  const spent = last?.flows ? Math.max(0, Math.round(last.flows.expense - last.flows.loans)) : null
  const name = last ? fmtMonthName(last.end) : ''

  const shares = room > 0 ? shareOut(room, r.people.map(p => p.living)) : []
  const figure = (amount: number, note: string | null) => <p className="household-review__sum"><strong className="household-review__total num">{fmt(amount)}</strong>{note && <span className="note">{note}</span>}</p>
  // one person's Overview: their part of the family's amount
  if (owner !== null) {
    const i = r.people.findIndex(p => p.member === owner)
    return i < 0 ? null : (
      <section className="card card--p spending-room" aria-labelledby="spending-room">
        <h2 className="panel-title" id="spending-room">{t(`${R}.personTitle`, { name: ownerName(owner) })}</h2>
        {figure(shares[i] ?? 0, t(`${R}.personOf`, { amount: fmt(room) }))}
        <p className="note">{t(`${R}.personUsually`, { amount: fmt(r.people[i].living) })}</p>
      </section>
    )
  }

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
  const loansFit = loans > 0 && size(fmt(loans)) <= usualAt
  // a narrow part under the loans gives its label the room after theirs
  const goalsAt = Math.max(pct(loans) / 100 * W, loansFit ? size(fmt(loans)) : 0)
  const goalsFit = goals > 0 && goalsAt + size(fmt(goals)) <= usualAt

  const words = [
    t(`${R}.describe`, { income: fmt(income), loans: fmt(loans), goals: fmt(goals), room: fmt(room) }),
    ...(spent === null ? [] : [t('common.labelValue', { label: name, value: `${fmt(spent)}.` })]),
    ...(r.overdue.length ? [t(`${R}.without`, { count: r.overdue.length, names: r.overdue.join(', ') })] : []),
  ].join(' ')
  const label = (at: number, text: string, amount: string, end = false) => (
    <span className={end ? 'room-bar__label room-bar__label--end' : 'room-bar__label'} style={end ? { right: `${100 - (at + size(amount)) / W * 100}%` } : { left: `${at / W * 100}%` }}>
      {text}<strong>{amount}</strong>
    </span>
  )
  return (
    <section className="card card--p spending-room" aria-labelledby="spending-room">
      <h2 className="panel-title" id="spending-room">{t(`${R}.title`)}</h2>
      {income <= 0 ? <p>{t(`${R}.noIncome`)}</p> : <>
        {figure(room, room > 0 ? t(`${R}.week`, { amount: fmt(r.perWeek) }) : null)}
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
        <p className="note">{t(living > room ? `${R}.usuallyOver` : `${R}.usuallyWithin`, { months: t('financialQuestions.months', { count: r.months }), spent: fmt(living), amount: fmt(Math.abs(room - living)) })}</p>
        {shares.length > 1 && <ul className="row-list" aria-label={t('cashflowPage.people.title')}>{r.people.map((p, i) => (
          <li key={p.member} className="row-list__row">
            <OwnerAvatar member={p.member} members={snapshot.members} />
            <div className="row-list__text"><strong>{ownerName(p.member)}</strong><span className="note">{t(`${R}.personUsually`, { amount: fmt(p.living) })}</span></div>
            <span className="row-list__value">{fmt(shares[i])}</span>
          </li>
        ))}</ul>}
      </>}
    </section>
  )
}
