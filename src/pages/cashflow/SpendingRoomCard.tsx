import { Trans, useTranslation } from 'react-i18next'
import { FactList } from '../../components/cards/FactList'
import { Link } from '../../components/ui/Link'
import type { SpendingRoom } from '../../domain/spendingRoom'

const R = 'cashflowPage.room'

/** "How much you can spend a month": the amount, what it is made of and how the average spending compares; in its place, why there is none */
export function SpendingRoomCard({ room, fmt }: { room: SpendingRoom; fmt: (v: number) => string }) {
  const { t } = useTranslation()
  const toGoals = (key: 'none' | 'overdue') => <p className="note"><Trans i18nKey={`${R}.${key}`} components={{ goals: <Link to="/goals" className="link-accent" /> }} /></p>
  return (
    <section className="card card--p cf-room" aria-labelledby="cf-room">
      <div className="panel-head">
        <h2 className="panel-title" id="cf-room">{t(`${R}.title`)}</h2>
        {room.state !== 'overdue' && <span className="note">{t(`${R}.average`, { count: room.months })}</span>}
      </div>
      {room.state === 'overdue' ? toGoals('overdue') : <>
        {room.state === 'none' ? toGoals('none') : <div className="cf-over"><strong>{fmt(room.room)}</strong><span>{t(`${R}.week`, { amount: fmt(room.perWeek) })}</span></div>}
        <FactList rows={[
          { key: 'income', label: t(`${R}.income`), value: fmt(room.income) },
          ...(Math.round(room.loans) > 0 ? [{ key: 'loans', label: t(`${R}.loans`), value: fmt(-room.loans) }] : []),
          ...(Math.round(room.goals) > 0 ? [{ key: 'goals', label: t(`${R}.goals`), note: t(Math.round(room.spare) < 0 ? `${R}.goalsNote` : `${R}.goalsPlan`), value: fmt(-room.goals) }] : []),
        ]} />
        <p>{Math.round(room.spare) < 0
          ? <Trans i18nKey={`${R}.over`} values={{ spent: fmt(room.living), amount: fmt(-room.spare) }} components={{ over: <span className="cf-room__over" /> }} />
          : t(`${R}.within`, { spent: fmt(room.living), spare: fmt(room.spare) })}</p>
      </>}
    </section>
  )
}
