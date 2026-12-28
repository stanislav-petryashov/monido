import { RecordKpis } from '../../components/cards/RecordKpis'
import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { lackPerMonth } from '../../domain/goals'
import { liquidKnown } from '../../domain/overviewBlocks'
import type { FireSummary } from '../../domain/types'
import { Link } from '../../components/ui/Link'
import { useSnapshot } from '../../lib/useFinanceData'
import { fmtMonthYear, fmtPct, fmtSpan } from '../../lib/formatters'
import { deadlineOf, lateBy, returnPct, type Tone } from './text'
import { progressOf, type GoalLine } from './view'

interface GoalHeadProps {
  /** The family's expected yearly return as a fraction (snapshot.expectedReturn) */
  annualReturn: number
  line: GoalLine
  /** The family's only goal: no queue, and its shortfall is said here */
  single: boolean
  fire: FireSummary | null
  /** The monthly saving; null — income and expenses are not tracked */
  saving: number | null
  /** The smallest saving that makes the deadline (savingToMeet); null — none to name */
  meet: number | null
  fmt: (v: number) => string
  /** «Update saved» and the «···» menu (GoalActions); null — a viewer */
  actions: ReactNode
  /** Opens the editor with this deadline month; null — a viewer (the words stay plain text) */
  onMoveDeadline: ((month: string) => void) | null
}

interface Kpi { key: string; label: string; value: string; meta?: string; tone?: Tone }

/**
 * The chosen goal's head: the name and tags (deadline, how far, its place in the plan), «Update saved» and the
 * «···» menu, the KPI strip, one verdict with the way out, the notice while the saving is unknown and the
 * source line. Independence reads its forecast with the return; the growth it needs is in «Forecasts».
 */
export function GoalHead({ line, single, fire, saving, meet, fmt, actions, onMoveDeadline, annualReturn }: GoalHeadProps) {
  const { t } = useTranslation()
  const snapshot = useSnapshot().data
  // unknown savings while income and expenses are tracked: no closed month with them yet, not tracking switched off
  const tracked = snapshot?.trackFlows === true
  const a = line.alloc
  const known = saving !== null && a !== null
  const deadline = deadlineOf(line)
  const target = line.item.targetBase
  const current = line.item.currentBase
  const money = (v: number | null) => (v === null ? '—' : fmt(v))
  const rate = returnPct(annualReturn)
  const steps = line.steps
  const reached = a?.projectedDate ?? null

  const gets = (): Kpi => {
    const label = t(single ? 'goalsPage.kpi.getsOne' : 'goalsPage.kpi.gets')
    if (!known || !steps) return { key: 'gets', label, value: '—', meta: t('goalsPage.kpi.unknown'), tone: 'gl-mut' }
    const lack = single ? lackPerMonth([a]) : 0
    if (Math.round(lack) > 0) return { key: 'gets', label, value: fmt(steps.now), meta: t('goalsPage.kpi.getsShort', { amount: fmt(lack) }) }
    const later = steps.later
    const meta = later
      ? (later.next !== null && Math.abs(later.next - later.perMonthBase) > 0.005
        ? t('goalsPage.kpi.getsLaterNext', { month: later.month, amount: fmt(later.perMonthBase), next: fmt(later.next) })
        : t('goalsPage.kpi.getsLater', { month: later.month, amount: fmt(later.perMonthBase) }))
      : steps.now > 0 && reached ? t('goalsPage.kpi.getsUntil', { month: reached }) : a.status === 'done' ? undefined : t('goalsPage.kpi.getsNone')
    return { key: 'gets', label, value: fmt(steps.now), meta }
  }
  const when = (label: string): Kpi => {
    if (!known) return { key: 'when', label, value: '—', meta: t('goalsPage.kpi.needFlows'), tone: 'gl-mut' }
    if (a.status === 'done') return { key: 'when', label, value: '—', meta: t('goalsPage.status.done') }
    if (!reached) return { key: 'when', label, value: '—', meta: t(a.unreachableReason ? `goalsPage.status.unreachableWhy.${a.unreachableReason}` : 'goalsPage.kpi.never'), tone: 'gl-late' }
    return a.status === 'on_track'
      ? { key: 'when', label, value: fmtMonthYear(reached), meta: t('goalsPage.kpi.onTime'), tone: 'gl-ok' }
      : { key: 'when', label, value: fmtMonthYear(reached), meta: t('goalsPage.kpi.lateBy', { span: lateBy(line, reached) }), tone: 'gl-late' }
  }
  const saved: Kpi = { key: 'saved', label: t('goalsPage.kpi.saved'), value: money(current), meta: target === null ? fmtPct(progressOf(line)) : t('goalsPage.kpi.savedMeta', { target: fmt(target) }) }
  const kpis: Kpi[] = line.isFire ? [saved, gets(), when(t('goalsPage.kpi.forecast', { rate }))] : [
    saved,
    !a || a.status === 'done'
      ? { key: 'need', label: t('goalsPage.kpi.need'), value: '—' }
      : a.monthsToDeadline > 0
        ? { key: 'need', label: t('goalsPage.kpi.need'), value: fmt(a.requiredMonthlyBase), meta: t('goalsPage.kpi.needMeta', { left: money(target === null || current === null ? null : target - current), span: fmtSpan(a.monthsToDeadline) }) }
        : { key: 'need', label: t('goalsPage.kpi.need'), value: money(target === null || current === null ? null : target - current), meta: t('goalsPage.kpi.needOverdue') },
    gets(),
    when(t('goalsPage.kpi.reached')),
  ]

  const verdict = known ? verdictOf() : null
  function verdictOf() {
    if (!a || a.status === null) return null
    if (a.status === 'done') return t('goalsPage.verdict.done')
    if (line.isFire) {
      const held = fire?.atDeadlineBase ?? null
      if (held === null || !target) return null
      const params = { rate, atDeadline: fmt(held), pct: fmtPct((held / target) * 100) }
      return steps && steps.now <= 0 && steps.later
        ? t('goalsPage.verdict.fireWaits', { ...params, month: steps.later.month })
        : t('goalsPage.verdict.fireNow', params)
    }
    if (a.status === 'on_track') return line.order === 1 && steps && !single
      ? t('goalsPage.verdict.onTrackFirst', { amount: fmt(steps.now), month: reached ?? deadline })
      : t('goalsPage.verdict.onTrack', { month: reached ?? deadline })
    if (a.monthsToDeadline <= 0) return reached
      ? t('goalsPage.verdict.overdue', { deadline: deadline, reached: reached })
      : t('goalsPage.verdict.overdueNever', { deadline: deadline })
    if (meet === null || line.atDeadline === null || target === null) return null
    const params = {
      deadline: deadline, atDeadline: fmt(line.atDeadline), gap: fmt(target - line.atDeadline),
      // the saving that makes it, rounded up to the unit shown: a rounded-down one would just miss
      meet: fmt(Math.ceil(meet)),
    }
    if (!reached) return t('goalsPage.verdict.lateNoMove', params)
    return (
      <Trans i18nKey="goalsPage.verdict.late" values={{ ...params, reached: reached }}
        components={{ move: onMoveDeadline ? <button type="button" className="link-button" onClick={() => onMoveDeadline(reached)} /> : <span /> }} />
    )
  }

  return (
    <section className="card gl-head">
      <div className="gl-head__top">
        <div className="gl-head__text">
          <h2 className="gl-head__name">{line.name}</h2>
          <ul className="gl-tags" aria-label={t('goalsPage.head.tags')}>
            <li className="gl-tag">{t('goalsPage.head.by', { month: deadline })}</li>
            <li className="gl-tag">{a && a.monthsToDeadline > 0 ? t('goalsPage.head.in', { span: fmtSpan(a.monthsToDeadline) }) : t('goalsPage.head.overdue')}</li>
            {/* the figures are in the page's currency: a goal kept in another one says so */}
            {snapshot && line.item.currency !== snapshot.baseCurrency && <li className="gl-tag">{line.item.currency}</li>}
            {line.order !== null && !single && <li className="gl-tag">{t('goalsPage.head.order', { n: line.order })}</li>}
          </ul>
        </div>
        {actions && <div className="gl-head__actions">{actions}</div>}
      </div>

      <RecordKpis className={line.isFire ? 'gl-kpis--three' : 'gl-kpis--four'} label={t('goalsPage.kpi.figures')} cells={kpis.map(k => ({ key: k.key, label: k.label, value: k.value, meta: k.meta ?? null, tone: k.tone === 'gl-ok' ? 'ok' : k.tone === 'gl-late' ? 'late' : undefined }))} />

      {verdict && <p className="gl-verdict">{verdict}</p>}
      {!a && <p className="gl-notice">{t('goalsPage.noRate', { currency: line.item.currency })}</p>}
      {saving === null && (tracked
        ? <p className="gl-notice">{t('goalsPage.noticeNoMonths')}</p>
        : <p className="gl-notice"><Trans i18nKey="goalsPage.notice" components={{ settings: <Link to="/settings/general" className="link-accent" /> }} /></p>)}
      <p className="gl-calc">
        {t('goalsPage.calcOff')}
        {snapshot && liquidKnown(snapshot) && ` ${t('goalsPage.onAccounts', { amount: fmt(snapshot.capital!.liquid) })}`}
        {line.isFire && ` ${t('goalsPage.calcFire', { rate })}`}
      </p>
    </section>
  )
}
