import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { SegmentedPills } from '../../components/ui/SegmentedPills'
import { fmtMonth, fmtPct } from '../../lib/formatters'
import type { MonthCoverage } from './monthCoverage'
import { wholeShare } from './wholeShare'
import '../../styles/month-coverage.css'

const P = 'modules.cashflow.flows.coverage'

/**
 * The card's title with its years, and the shown year's months, each with the share of its expenses the categories split.
 * A month still being closed is split in Close month: it is here only when the address asks for it or nothing is closed yet.
 */
export function MonthOverview({ items, selected, onSelect, share, title, titleId, controls }: {
  items: MonthCoverage[]; selected: string; onSelect: (month: string) => void
  /** The share of a closed month's expenses and income the categories split, %, in the base currency; null — none known */
  share: (month: string) => { expense: number | null; income: number | null }
  title: string
  titleId: string
  /** The id of what the chosen month shows */
  controls: string
}) {
  const { t } = useTranslation()
  const root = useRef<HTMLDivElement>(null)
  const remembered = useRef(new Map<string, string>())
  const year = selected.slice(0, 4)
  const closed = items.filter(item => item.status !== 'notClosed')
  const listed = closed.length > 0 ? items.filter(item => item.status !== 'notClosed' || item.month === selected) : items
  const years = [...new Set(listed.map(item => item.month.slice(0, 4)))].sort()
  const months = listed.filter(item => item.month.startsWith(year)).sort((a, b) => a.month.localeCompare(b.month))

  // the chosen year and month are in view in their scrolling rows
  useEffect(() => {
    for (const button of root.current?.querySelectorAll<HTMLElement>('[aria-pressed=true]') ?? []) {
      const row = button.parentElement!
      const at = button.getBoundingClientRect(), frame = row.getBoundingClientRect()
      if (at.left < frame.left) row.scrollLeft -= frame.left - at.left
      else if (at.right > frame.right) row.scrollLeft += at.right - frame.right
    }
  }, [selected])

  function chooseYear(next: string) {
    remembered.current.set(year, selected)
    const candidates = listed.filter(item => item.month.startsWith(next)).sort((a, b) => b.month.localeCompare(a.month))
    const month = candidates.find(item => item.month === remembered.current.get(next)) ?? candidates.find(item => item.selectable) ?? candidates[0]
    if (month) onSelect(month.month)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const buttons = [...((event.target as HTMLElement).closest('[role=group]')?.querySelectorAll('button') ?? [])]
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)))
    buttons[next]?.focus({ preventScroll: true })
    buttons[next]?.click()
  }

  return (
    <div ref={root} onKeyDown={onKeyDown}>
      <div className="panel-head">
        <h2 className="panel-title" id={titleId}>{title}</h2>
        {years.length > 1 && <SegmentedPills overflow="scroll" ariaLabel={t(`${P}.years`)} items={years} active={year} onSelect={chooseYear} />}
      </div>
      <div className="month-ledger" role="group" aria-label={year}>
        {months.map(({ month, status }) => {
          const part = status === 'notClosed' ? { expense: null, income: null } : share(month)
          const broken = status === 'over' || status === 'orphaned'
          const text = part.expense !== null ? t(`${P}.expensesPct`, { pct: fmtPct(wholeShare(part.expense), { digits: 0 }) }) : part.income !== null ? t(`${P}.incomeOnly`) : null
          const shown = part.expense ?? part.income
          return (
            <button type="button" className="month-ledger__entry" data-status={status} key={month} aria-pressed={month === selected} aria-controls={controls}
              aria-label={`${fmtMonth(month)}: ${[text, (broken || text === null) && t(`${P}.${status}`)].filter(Boolean).join(', ')}`} onClick={() => onSelect(month)}>
              <span className="month-ledger__month">{t(`dates.monthShort.${Number(month.slice(5))}`)}</span>
              <span className="month-ledger__status">{shown === null ? '—' : fmtPct(wholeShare(shown), { digits: 0 })}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
