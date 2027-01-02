import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { GoalStatus } from './GoalStatus'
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
      </div>
      <ol className="row-list">
        {queued.map(line => {
          const { id, name, order, alloc, stages } = line
          return (
            <li key={id} className="row-list__row">
              <span className="gl-queue__n" aria-hidden="true">{order}</span>
              <span className="row-list__text">
                <strong>{name}</strong>
                {alloc.status !== 'done' && <span className="note">{stages ? stagesText(t, stages, fmt) : t('goalsPage.queue.need', { amount: fmt(alloc.requiredMonthlyBase) })}</span>}
              </span>
              {alloc.status !== null && <span className="row-list__value"><GoalStatus line={line} /></span>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
