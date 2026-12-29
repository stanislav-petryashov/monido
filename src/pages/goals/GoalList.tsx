import type { ReactNode } from 'react'
import { ProgressTrack } from '../../components/ui/ProgressTrack'
import { useTranslation } from 'react-i18next'
import { lackPerMonth, missesDeadline } from '../../domain/goals'
import { fmtPct } from '../../lib/formatters'
import { statusLine } from './text'
import { progressOf, type GoalLine } from './view'

interface GoalListProps {
  lines: GoalLine[]
  /** The monthly saving the plan shares (the 3-month average); null — income and expenses are not tracked */
  saving: number | null
  /** What the goals need a month to make their deadlines */
  need: number
  /** What of the saving no goal takes (0 or below: nothing) */
  spare: number
  /** Which months the saving is of, as words ("the average of July–September 2026") */
  basis: string
  selected: string | null
  onSelect: (id: string) => void
  fmt: (v: number) => string
  /** Under the saving: the "what if we saved X a month" field */
  whatIf?: ReactNode
  /** The saving shown is a "what if", not the family's: the head says so */
  hypothetical?: boolean
}

/**
 * The goals list: the saving a month against what the goals need (a bullet), what the goals not on time lack and which they
 * are, then a row per goal in the plan's order — the name, the share saved with a violet progress fill, on time or not (several goals only). While the saving is unknown the head names only the need, and every status says there is no data.
 */
export function GoalList({ lines, saving, need, spare, basis, selected, onSelect, fmt, whatIf, hypothetical = false }: GoalListProps) {
  const { t } = useTranslation()
  const late = lines.filter(l => l.alloc && missesDeadline(l.alloc))
  // only the goals that miss their deadlines lack money: one on time may wait its turn in the queue
  const lack = lackPerMonth(lines.flatMap(l => l.alloc ?? []))
  // one goal's lateness and shortfall are on the goal itself, beside the list
  const single = lines.length === 1
  return (
    <section className="card gl-list" aria-label={t('goalsPage.list.label')}>
      {saving === null ? (
        <div className="gl-total">
          <div className="gl-total__l">{t('goalsPage.list.needOff')}</div>
          <div className="gl-total__v num">{fmt(need)}</div>
          <div className="gl-total__m">{t('goalsPage.list.needOffMeta')}</div>
        </div>
      ) : (
        <div className="gl-total">
          <div className="gl-total__l">{t(hypothetical ? 'goalsPage.whatIf.saving' : 'goalsPage.list.saving')}</div>
          <div className="gl-total__v num">{fmt(saving)}</div>
          <div className="gl-total__m">{basis}</div>
          {need > 0 && (
            <>
              <div className="gl-track" role="img" aria-label={t('goalsPage.list.bullet', { saving: fmt(saving), need: fmt(need) })}>
                <i style={{ width: `${Math.min(100, (saving / need) * 100)}%` }} />
              </div>
              <div className="gl-total__ends">
                <span>{t('goalsPage.list.need', { amount: fmt(need) })}</span>
                {late.length === 0 && Math.round(spare) > 0 && <span className="gl-ok">{t('goalsPage.list.enough', { amount: fmt(spare) })}</span>}
              </div>
              {!single && Math.round(lack) > 0 && <div className="gl-total__ends"><span className="gl-late">{t('goalsPage.list.lack', { amount: fmt(lack), names: late.map(l => l.name).join(', ') })}</span></div>}
            </>
          )}
          {whatIf}
        </div>
      )}
      {lines.map(l => {
        const pct = progressOf(l)
        const status = statusLine(t, l)
        return (
          <button key={l.id} type="button" className="gl-row" aria-current={l.id === selected ? 'true' : undefined} onClick={() => onSelect(l.id)}>
            <span className="gl-row__name">{l.name}</span>
            {/* the button's name takes the percent from the bar, in words, and only once */}
            <span className="gl-row__pct num" aria-hidden="true">{fmtPct(pct)}</span>
            <ProgressTrack pct={pct} className="gl-row__progress" label={t('goalsPage.list.progress', { pct: fmtPct(pct) })} valueText={t('goalsPage.list.progress', { pct: fmtPct(pct) })} />
            {!single && <span className={`gl-row__st ${status.tone}`}>{status.text}</span>}
          </button>
        )
      })}
    </section>
  )
}
