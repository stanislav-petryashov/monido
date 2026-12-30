import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ProgressTrack } from '../../components/ui/ProgressTrack'
import { roundedUp } from '../../domain/goals'
import { fmtPct } from '../../lib/formatters'
import { statusLine } from './text'
import { progressOf, type GoalLine } from './view'

interface GoalListProps {
  lines: GoalLine[]
  /** The monthly saving the plan shares; null: income and expenses are not tracked */
  saving: number | null
  /** What the goals need a month to make their deadlines */
  need: number
  /** What to add to the saving so that every goal makes its deadline (savingToMeet); null: they all do, or one cannot any more */
  extra: number | null
  /** What of the saving no goal takes (0 or below: nothing) */
  spare: number
  /** Which months the saving is of, as words ("on average over 12 months") */
  basis: string
  selected: string | null
  onSelect: (id: string) => void
  fmt: (v: number) => string
  /** Under the goals: the "a month for all goals" field */
  whatIf?: ReactNode
  /** The saving shown is a "what if", not the family's: the head says so */
  hypothetical?: boolean
}

/**
 * The goals: what the family saves a month and what is missing for every deadline, a row per goal in the plan's order (the name,
 * the share saved with a bar, the month it is reached and whether that is in time), and the field that tries another saving.
 * While the saving is unknown the head names only the need, and every status says there is no data.
 */
export function GoalList({ lines, saving, need, extra, spare, basis, selected, onSelect, fmt, whatIf, hypothetical = false }: GoalListProps) {
  const { t } = useTranslation()
  const allInTime = lines.every(l => l.alloc?.status === 'on_track' || l.alloc?.status === 'done')
  return (
    <section className="card gl-list" aria-label={t('goalsPage.list.label')}>
      <div className="gl-total">
        <div className="gl-total__l">{t(saving === null ? 'goalsPage.list.needOff' : hypothetical ? 'goalsPage.whatIf.saving' : 'goalsPage.list.saving')}</div>
        <div className="gl-total__v num">{fmt(saving ?? need)}</div>
        <p className="gl-total__m">
          {saving === null ? t('goalsPage.list.needOffMeta') : basis}
          {extra !== null && ` ${t('goalsPage.list.extra', { amount: fmt(roundedUp(extra)) })}`}
          {saving !== null && need > 0 && allInTime && Math.round(spare) > 0 && ` ${t('goalsPage.list.enough', { amount: fmt(spare) })}`}
        </p>
      </div>
      <div className="gl-rows">
        {lines.map(l => {
          const pct = progressOf(l)
          const status = statusLine(t, l)
          return (
            <button key={l.id} type="button" className="gl-row" aria-current={l.id === selected ? 'true' : undefined} onClick={() => onSelect(l.id)}>
              <span className="gl-row__name">{l.name}</span>
              {/* the button's name takes the percent from the bar, in words, and only once */}
              <span className="gl-row__pct num" aria-hidden="true">{fmtPct(pct)}</span>
              <ProgressTrack pct={pct} className="gl-row__progress" label={t('goalsPage.list.progress', { pct: fmtPct(pct) })} valueText={t('goalsPage.list.progress', { pct: fmtPct(pct) })} />
              <span className={status.late ? 'gl-row__st gl-late' : 'gl-row__st'}>{status.text}</span>
            </button>
          )
        })}
      </div>
      {whatIf}
    </section>
  )
}
