import type { ReactNode } from 'react'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { shiftMonth } from '../../domain/dates'
import type { AssetPeriod } from '../../domain/types'
import { PillsOrMenu } from '../../components/ui/PillsOrMenu'
import { fmtDate, fmtMonth } from '../../lib/formatters'
import { ASSET_PERIODS } from '../../domain/types'
import { PHONE, useMedia } from '../../lib/media'
import { periodLabel } from './text'

interface PeriodControlProps {
  kind: AssetPeriod
  end: string
  /** The period's months, oldest first */
  months: string[]
  /** Every month with flows, oldest first */
  all: string[]
  /** The last closed month: "›" stops there */
  last: string
  onKind: (kind: AssetPeriod) => void
  onMonth: (month: string) => void
  /** Stands after the step: what the period is compared with */
  children?: ReactNode
}

/**
 * The page's one period: Month / Quarter / Year / All time and "‹ month ›" stepping the period's last month through the
 * months with flows; "›" is disabled at the last closed month (its title names the open one). All time and a single month have no steps.
 */
export function PeriodControl({ kind, end, months, all, last, onKind, onMonth, children }: PeriodControlProps) {
  const { t } = useTranslation()
  // a phone has the room for the compare menu beside a year only when its months are short
  const short = useMedia(PHONE) && months.length > 3
  const label = short ? `${fmtDate(months[0])}–${fmtDate(months[months.length - 1])}` : periodLabel(months)
  const i = all.indexOf(end)
  return (
    <div className="cf-period">
      <PillsOrMenu overflow="scroll" ariaLabel={t('cashflowPage.period.group')} items={ASSET_PERIODS} active={kind} onSelect={onKind} text={p => t(`cashflowPage.period.${p}`)} />
      <div className="cf-period__row">{kind === 'all' || all.length < 2 ? <span className="cf-period__range">{periodLabel(months)}</span> : (
        <div className="cf-period__step">
          <button type="button" className="icon-btn" aria-label={t('cashflowPage.period.earlier')} disabled={i <= 0} onClick={() => onMonth(all[i - 1])}>
            <IconChevronLeft size={18} stroke={2} aria-hidden="true" />
          </button>
          <span className="cf-period__range" aria-live="polite">{label}</span>
          <button type="button" className="icon-btn" aria-label={t('cashflowPage.period.later')} disabled={end >= last}
            title={end >= last ? t('cashflowPage.period.notClosed', { month: fmtMonth(shiftMonth(last, 1)) }) : undefined} onClick={() => onMonth(all[i + 1])}>
            <IconChevronRight size={18} stroke={2} aria-hidden="true" />
          </button>
        </div>
      )}{children}</div>
    </div>
  )
}
