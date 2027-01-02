import { useTranslation } from 'react-i18next'
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react'
import { Chip } from '../../components/ui/Chip'
import { missesDeadline } from '../../domain/goals'
import { fmtMonth } from '../../lib/formatters'
import type { GoalLine } from './view'

/** A deadline that is this month or has passed; nothing for one ahead and for a reached goal */
export function DueChip({ due }: { due: GoalLine['due'] }) {
  const { t } = useTranslation()
  return due && <Chip color={due === 'passed' ? 'error' : 'secondary'}>{t(`goalsPage.due.${due}`)}</Chip>
}

/**
 * Whether a goal makes its deadline: a check or a warning beside the month the plan reaches it, in words for a screen
 * reader; the chip once the deadline has come; in words what has no month (reached, never, no data, no rate).
 */
export function GoalStatus({ line: { alloc: a, due, item } }: { line: GoalLine }) {
  const { t } = useTranslation()
  if (due) return <DueChip due={due} />
  if (!a) return <>{t('goalsPage.status.noRate', { currency: item.currency })}</>
  if (a.status === 'done') return <>{t('goalsPage.status.done')}</>
  if (a.status === null) return <>{t('goalsPage.status.unknown')}</>
  const late = missesDeadline(a), Icon = late ? IconAlertTriangle : IconCheck
  return (
    <span className={late ? 'gl-status gl-late' : 'gl-status'}>
      <Icon size={16} stroke={2} aria-hidden="true" />
      {a.projectedDate === null ? t('goalsPage.status.never') : <span><span className="sr-only">{t(late ? 'goalsPage.status.misses' : 'goalsPage.status.makes')}</span> {fmtMonth(a.projectedDate)}</span>}
    </span>
  )
}
