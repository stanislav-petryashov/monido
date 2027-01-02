import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { FigureMeter } from '../../components/ui/FigureMeter'
import { Link } from '../../components/ui/Link'
import { missesDeadline } from '../../domain/goals'
import { fmtMonth, fmtPct } from '../../lib/formatters'
import { useSnapshot } from '../../lib/useFinanceData'
import { DueChip } from './GoalStatus'
import { deadlineOf, distance, stagesText } from './text'
import { progressOf, type GoalLine } from './view'

interface GoalHeadProps {
  line: GoalLine
  /** The monthly saving; null: income and expenses are not tracked */
  saving: number | null
  fmt: (v: number) => string
  /** «Update saved» and the «···» menu (GoalActions); null: a viewer */
  actions: ReactNode
  /** Opens the editor with this deadline month; null: a viewer */
  onMoveDeadline: ((month: string) => void) | null
}

interface Fact { key: string; label: string; value: string; note?: ReactNode; late?: boolean }

/**
 * The chosen goal: its name with «Update saved» and the menu, the share saved with a bar and what it holds by a deadline it
 * misses, and beside them the deadline, the month the plan reaches it and what goes into it a month. A notice while the
 * saving is unknown.
 */
export function GoalHead({ line, saving, fmt, actions, onMoveDeadline }: GoalHeadProps) {
  const { t } = useTranslation()
  const snapshot = useSnapshot().data
  // unknown savings while income and expenses are tracked: no closed month with them yet, not tracking switched off
  const tracked = snapshot?.trackFlows === true
  const { alloc: a, stages, atDeadline, item: { targetBase: target, currentBase: current } } = line
  const reached = a?.projectedDate ?? null
  const late = a !== null && missesDeadline(a)
  const pct = fmtPct(progressOf(line))
  // what it holds by a deadline it misses, as a mark on the bar; a deadline that has come has the chip
  const short = late && !line.due && atDeadline !== null && target !== null && target > 0 ? { at: (atDeadline / target) * 100, amount: atDeadline } : null

  const facts: Fact[] = [{ key: 'deadline', label: t('goalsPage.kpi.deadline'), value: fmtMonth(deadlineOf(line)), note: line.due && <DueChip due={line.due} /> }]
  if (a?.status === 'done') facts.push({ key: 'when', label: t('goalsPage.kpi.forecast'), value: t('goalsPage.status.done') })
  else if (a && stages) {
    const when = distance(t, line, reached)
    const zero = stages.every(s => s.perMonthBase <= 0)
    facts.push(reached === null
      ? { key: 'when', label: t('goalsPage.kpi.forecast'), value: '—', note: a.unreachableReason && t(`goalsPage.status.unreachableWhy.${a.unreachableReason}`), late: true }
      : { key: 'when', label: t('goalsPage.kpi.forecast'), value: fmtMonth(reached), note: line.due ? undefined : when.text, late: when.late })
    facts.push({
      key: 'now', label: t('goalsPage.kpi.now'), value: fmt(stages[0].perMonthBase),
      // the row's figure is the first stage: the note starts at the next one
      note: zero ? t(a.unreachableReason === 'no_savings' ? 'goalsPage.kpi.noSavings' : 'goalsPage.kpi.getsNone') : stages.length === 1 ? t('goalsPage.kpi.perMonth') : stagesText(t, [{ ...stages[0], perMonthBase: 0 }, ...stages.slice(1)], fmt),
    })
  } else if (a) facts.push({ key: 'need', label: t('goalsPage.kpi.need'), value: fmt(a.monthsToDeadline > 0 || target === null || current === null ? a.requiredMonthlyBase : target - current) })
  // the figures are in the page's currency: a goal kept in another one says so
  if (snapshot && line.item.currency !== snapshot.baseCurrency) facts.push({ key: 'currency', label: t('goalsPage.form.currency'), value: line.item.currency })

  return (
    <section className="card gl-head">
      <div className="gl-head__top">
        <h2 className="panel-title gl-head__name">{line.name}</h2>
        {actions && <div className="gl-head__actions">{actions}</div>}
      </div>
      <div className="gl-head__cols">
        <div className="gl-head__saved">
          <FigureMeter value={pct} pct={progressOf(line)} tick={short?.at} tickLabel={short && t('goalsPage.kpi.tick', { pct: fmtPct(short.at) })}
            valueText={short ? `${pct}. ${t('goalsPage.kpi.atDeadline', { amount: fmt(short.amount), pct: fmtPct(short.at) })}` : pct}
            label={current === null || target === null ? t('goalsPage.kpi.saved') : t('goalsPage.kpi.savedOf', { saved: fmt(current), target: fmt(target) })} />
          {late && !line.isFire && reached !== null && onMoveDeadline && (
            <button type="button" className="link-button" onClick={() => onMoveDeadline(reached)}>{t('goalsPage.kpi.move', { month: reached })}</button>
          )}
        </div>
        <ul className="row-list gl-facts" aria-label={t('goalsPage.kpi.figures')}>
          {facts.map(f => (
            <li key={f.key} className="row-list__row">
              <span className="row-list__text">{f.label}{f.note && <span className={f.late ? 'note gl-late' : 'note'}>{f.note}</span>}</span>
              <span className="row-list__value">{f.value}</span>
            </li>
          ))}
        </ul>
      </div>
      {!a && <p className="note">{t('goalsPage.noRate', { currency: line.item.currency })}</p>}
      {saving === null && (tracked
        ? <p className="note">{t('goalsPage.noticeNoMonths')}</p>
        : <p className="note"><Trans i18nKey="goalsPage.notice" components={{ settings: <Link to="/settings/general" className="link-accent" /> }} /></p>)}
    </section>
  )
}
