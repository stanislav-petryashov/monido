import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SegmentedPills } from '../../components/ui/SegmentedPills'
import { extraToMeet, goalPace, paceSteps, roundedUp } from '../../domain/goals'
import { fmtMonth } from '../../lib/formatters'
import { usePrivacy } from '../../lib/privacy'
import { AmountInput } from '../admin/ui/AmountInput'
import { Field } from '../admin/ui/Field'
import { parseAmount } from '../admin/amount'
import { PaceChart, type PaceTone } from './PaceChart'
import { distance, returnPct } from './text'
import type { GoalLine } from './view'

interface PaceCardProps {
  line: GoalLine
  /** The family's expected yearly return as a fraction: independence grows at it */
  annualReturn: number
  /** The plan's month 0, 'YYYY-MM' */
  month: string
  fmt: (v: number) => string
}

/**
 * «If you save more or less»: the goal at its planned contributions, at a step more and a step less a month, as three lines and
 * three rows with the month each reaches it and how far that is from the deadline. A late goal opens on the step that makes
 * its deadline. Only this goal's contribution changes and nothing is saved. Nothing for a goal reached already, without a rate, or while the
 * savings are unknown; no slower pace for one that gets nothing.
 */
export function PaceCard({ line, annualReturn, month, fmt }: PaceCardProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const titleId = useId()
  const [chosen, setChosen] = useState<string | null>(null)
  const [other, setOther] = useState('')
  const { alloc, stages, item: { targetBase: target, currentBase: held } } = line
  if (!alloc || !stages || alloc.status === 'done' || target === null || held === null) return null
  const rate = line.isFire ? annualReturn : 0
  const months = alloc.monthsToDeadline
  const needed = extraToMeet(held, target, alloc.shares, rate, months)
  const toDeadline = needed === null ? null : roundedUp(needed)
  const contribution = Math.max(...stages.map(s => s.perMonthBase))
  const [low, mid, high] = paceSteps(contribution > 0 ? contribution : 3 * (toDeadline ?? (target - held) / 12))
  const steps = toDeadline === null ? [low, mid, high] : [mid, high]
  const start = toDeadline === null ? String(mid) : 'deadline'
  const pick = chosen ?? start
  const amountOf = (option: string) => (option === 'deadline' ? toDeadline ?? mid : Number(option))
  // an empty or unread own amount keeps the step the card opened on
  const typed = parseAmount(other).value
  const step = pick === 'other' ? (typed !== null && typed > 0 ? typed : amountOf(start)) : amountOf(pick)

  const run = (extra: number) => goalPace(held, target, alloc.shares, rate, month, extra)
  const now = run(0), faster = run(step), slower = contribution > 0 ? run(-step) : null
  const from = (reached: string | null) => distance(t, line, reached)
  const [first, later] = stages
  const planned = contribution <= 0 ? t('goalsPage.pace.nothing') : later ? t('goalsPage.pace.plan') : t('goalsPage.pace.each', { amount: fmt(first.perMonthBase) })
  const less = step >= contribution ? t('goalsPage.pace.nothing')
    : !later ? t('goalsPage.pace.each', { amount: fmt(first.perMonthBase - step) })
      : first.perMonthBase > 0 ? t('goalsPage.pace.less', { amount: fmt(step) }) : t('goalsPage.pace.lessFrom', { amount: fmt(step), month: later.month })
  const rows: { tone: PaceTone; name: string; text: string; reached: string | null }[] = [
    { tone: from(faster.month).late ? 'fast' : 'met', name: t('goalsPage.pace.faster'), text: t('goalsPage.pace.more', { amount: fmt(step) }), reached: faster.month },
    { tone: 'now', name: t('goalsPage.pace.now'), text: planned, reached: now.month },
    ...(slower ? [{ tone: 'slow' as const, name: t('goalsPage.pace.slower'), text: less, reached: slower.month }] : []),
  ]
  // masked amounts would all read alike
  const options = [...(toDeadline === null ? [] : ['deadline']), ...(hidden ? [] : steps.map(String)), 'other']

  return (
    <section className="card gl-card" aria-labelledby={titleId}>
      <div className="card-hd--row gl-card__hd">
        <h2 className="panel-title" id={titleId}>{t('goalsPage.pace.title')}</h2>
        <SegmentedPills items={options} active={pick} onSelect={setChosen} ariaLabel={t('goalsPage.pace.step')} overflow="scroll"
          label={o => (o === 'deadline' ? t('goalsPage.pace.toDeadline') : o === 'other' ? t('goalsPage.pace.other') : fmt(Number(o)))} />
      </div>
      {pick === 'other' && (
        <div className="gl-pace__other">
          <Field label={t('goalsPage.pace.amount')}>
            <AmountInput label={t('goalsPage.pace.amount')} value={other} onChange={setOther} autoFocus />
          </Field>
        </div>
      )}
      <PaceChart target={target} months={months} month={month} label={t('goalsPage.pace.chart', { name: line.name })}
        paces={[...(slower ? [{ tone: 'slow' as const, pace: slower }] : []), { tone: rows[0].tone, pace: faster }, { tone: 'now', pace: now }]} />
      <ul className="row-list gl-paces">
        {rows.map(r => {
          const { text, late } = from(r.reached)
          return (
            <li key={r.tone} className="row-list__row">
              <i className={`gl-pace gl-pace--${r.tone}`} aria-hidden="true" />
              <span className="row-list__text"><strong>{r.name}</strong><span className="note">{r.text}</span></span>
              <span className="row-list__value">
                {r.reached === null ? t('goalsPage.pace.never') : fmtMonth(r.reached)}
                {text && <span className={`note ${late ? 'gl-late' : 'gl-ok'}`}>{text}</span>}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="note">{line.isFire && `${t('goalsPage.pace.growth', { rate: returnPct(annualReturn) })} `}{t('goalsPage.pace.note')}</p>
    </section>
  )
}
