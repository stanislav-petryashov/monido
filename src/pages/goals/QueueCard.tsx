import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { missesDeadline } from '../../domain/goals'
import { fmtMonth } from '../../lib/formatters'
import { stagesText } from './text'
import type { GoalLine } from './view'

/**
 * The goals in the order the plan pays into them, the nearest deadline first: what each gets a month and from when, the month it
 * is reached and whether that is in time. While the savings are unknown: the order and what each needs a month.
 */
export function QueueCard({ lines, fmt }: { lines: GoalLine[]; fmt: (v: number) => string }) {
  const { t } = useTranslation()
  const titleId = useId()
  const queued = lines.flatMap(l => (l.alloc ? [{ ...l, alloc: l.alloc }] : []))
  if (queued.length < 2) return null
  return (
    <section className="card gl-card" aria-labelledby={titleId}>
      <div className="card-hd--row gl-card__hd">
        <h2 className="panel-title" id={titleId}>{t('goalsPage.queue.title')}</h2>
        <span className="note">{t('goalsPage.queue.meta')}</span>
      </div>
      <ol className="row-list">
        {queued.map(({ id, name, order, alloc, stages }) => {
          const done = alloc.status === 'done'
          return (
            <li key={id} className="row-list__row">
              <span className="gl-queue__n" aria-hidden="true">{order}</span>
              <span className="row-list__text">
                <strong>{name}</strong>
                {!done && <span className="note">{stages ? stagesText(t, stages, fmt) : t('goalsPage.queue.need', { amount: fmt(alloc.requiredMonthlyBase) })}</span>}
              </span>
              {alloc.status !== null && (
                <span className="row-list__value">
                  {done ? t('goalsPage.status.done') : alloc.projectedDate === null ? t('goalsPage.pace.never') : fmtMonth(alloc.projectedDate)}
                  {alloc.projectedDate !== null && <span className={missesDeadline(alloc) ? 'note gl-late' : 'note'}>{t(missesDeadline(alloc) ? 'goalsPage.queue.late' : 'goalsPage.when.onTime')}</span>}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
