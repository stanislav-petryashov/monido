import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { EChartsType } from 'echarts/core'
import { useTranslation } from 'react-i18next'
import type { CapitalHistoryModel } from '../../lib/capitalHistory'
import { fmtDate, fmtMonth, fmtNum } from '../../lib/formatters'
import { useDashboard } from '../../lib/dashboardState'
import { PRIVACY_MASK, usePrivacy } from '../../lib/privacy'
import { PHONE, useMedia } from '../../lib/media'
import { readCssPx, resolveColor } from '../../lib/chartColors'
import { niceAxis, spread } from '../../lib/chartAxis'
import { ThemedChart } from './ThemedChart'

interface Props {
  model: CapitalHistoryModel
  selectedMonth: string | null
  onSelectMonth: (month: string, source: 'pointer' | 'keyboard') => void
  /** '100%' fills a parent of a definite height */
  height: number | '100%'
  /** Net worth alone as a line from its own low, with a floating tooltip; without it, what the family has and owes with net worth between */
  overview?: boolean
}
type SeriesKey = 'capital' | 'assets' | 'debts'
const FIELD = { capital: 'netWorth', assets: 'assets', debts: 'liabilities' } as const
const AXIS = { left: 44, top: 16, bottom: 32 }
/** An end label's height: two lines of text */
const LABEL_HEIGHT = 46

const REPLACE_SERIES = ['series']
const key = (name: string) => `pages.netWorth.historyPanel.${name}`

/** ECharts draws marks; every tooltip and accessible money label is current React text. */
export function AreaChart({ model, selectedMonth, onSelectMonth, height, overview = false }: Props) {
  const { t } = useTranslation()
  const { fmt, fmtCompact } = useDashboard()
  const { hidden } = usePrivacy()
  const phone = useMedia(PHONE)
  const id = useId()
  const [interaction, setInteraction] = useState<{ month: string; source: 'pointer' | 'keyboard'; shown: boolean; revision: string } | null>(null)
  const revision = JSON.stringify(model)
  const latest = useRef({ model, selectedMonth, onSelectMonth, revision })
  const instance = useRef<EChartsType | null>(null)
  const detach = useRef<(() => void) | null>(null)
  const frame = useRef<number | null>(null)
  const guard = useRef<string | null>(null)
  const clearFrame = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
  }, [])
  const schedule = useCallback(() => {
    if (frame.current !== null) return
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      const chart = instance.current, current = latest.current
      if (!chart || chart.isDisposed() || !current.selectedMonth) return
      const index = current.model.selected.findIndex(m => m.month === current.selectedMonth)
      if (index < 0) return
      const x = chart.convertToPixel({ xAxisIndex: 0 }, index), y = chart.getHeight() / 2
      if (typeof x !== 'number' || !Number.isFinite(x) || !chart.containPixel({ gridIndex: 0 }, [x, y])) return
      const next = JSON.stringify([current.revision, index, x, y])
      if (guard.current === next) return
      guard.current = next
      chart.dispatchAction({ type: 'updateAxisPointer', x, y, axesInfo: [{ axisDim: 'x', axisIndex: 0, value: index }] }, { silent: true })
    })
  }, [])
  const ready = useCallback((chart: EChartsType) => {
    clearFrame()
    detach.current?.()
    instance.current = chart
    guard.current = null
    const finished = () => { if (instance.current === chart && !chart.isDisposed()) schedule() }
    chart.on('finished', finished)
    detach.current = () => { chart.off('finished', finished) }
    schedule()
  }, [clearFrame, schedule])
  useLayoutEffect(() => {
    latest.current = { model, selectedMonth, onSelectMonth, revision }
    schedule()
  })
  useLayoutEffect(() => () => { clearFrame(); detach.current?.(); detach.current = null; instance.current = null }, [clearFrame])
  const events = useMemo(() => ({
    updateaxispointer: (event: unknown, chart: EChartsType) => {
      if (instance.current !== chart || chart.isDisposed() || !event || typeof event !== 'object') return
      const axes = (event as { axesInfo?: { axisDim?: string; axisIndex?: number; value?: unknown }[] }).axesInfo
      if (!Array.isArray(axes)) return
      const i = axes.find(a => a?.axisDim === 'x' && a.axisIndex === 0)?.value
      const current = latest.current
      if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= current.model.selected.length) {
        if (!axes.length) setInteraction(old => old?.shown ? { ...old, shown: false } : old)
        return
      }
      const month = current.model.selected[i].month
      setInteraction(old => old?.source === 'pointer' && old.shown && old.month === month && old.revision === current.revision ? old : { month, source: 'pointer', shown: true, revision: current.revision })
      if (current.selectedMonth !== month) current.onSelectMonth(month, 'pointer')
    },
  }), [])
  const index = model.selected.findIndex(m => m.month === selectedMonth)
  const selected = model.selected[index]
  const amountOf = (k: SeriesKey, point = selected?.point) => {
    const v = point?.[FIELD[k]]
    return v !== undefined && Number.isFinite(v) ? v : null
  }
  const column = (k: SeriesKey) => model.selected.map(m => amountOf(k, m.point))
  // without a debt all there is is net worth: one line
  const owes = !overview && column('debts').some(v => v)
  const keys: SeriesKey[] = owes ? ['assets', 'capital', 'debts'] : ['capital']
  const name = (k: SeriesKey) => t(key(overview ? k : `end.${k}`))
  const rows = keys.map(k => {
    const v = amountOf(k)
    return { key: k, amount: v === null ? t(key('unavailableValue')) : hidden ? PRIVACY_MASK : fmt(v) }
  })
  const date = <p className="capital-chart__date">{selected ? fmtMonth(selected.month) : t(key('empty'))}</p>
  const values = <dl className="capital-chart__values">{rows.map(s => <div key={s.key}>
      <dt>{overview && <i aria-hidden="true" />}{name(s.key)}</dt>
      <dd>{s.amount}</dd>
    </div>)}</dl>
  const details = <>{date}{selected?.point ? values : <p className="note">{t(key('missingMonth'))}</p>}</>
  // the end labels stay where the lines end; the amounts in them are the chosen month's
  const axis = niceAxis([...column('assets'), ...column('debts')].filter(v => v !== null))
  const end = model.selected.findLast(m => m.point)?.point
  // net worth is named in the middle of its fill; without debts it is a line of its own
  const endsAt = (k: SeriesKey) => k === 'capital' && keys.length > 1 ? ((amountOf('debts', end) ?? 0) + (amountOf('assets', end) ?? 0)) / 2 : amountOf(k, end) ?? 0
  const plotHeight = typeof height === 'number' ? height - AXIS.top - AXIS.bottom : 0
  const labelAt = overview ? [] : spread(keys.map(k => AXIS.top + (axis.max - endsAt(k)) / (axis.max - axis.min) * plotHeight), LABEL_HEIGHT, AXIS.top + plotHeight)
  const atEnd = index === model.selected.length - 1
  // the tooltip stands beside the point, on the side with room; 28px and 96px: the plot's right margin and the widest axis labels
  const at = model.selected.length > 1 ? index / (model.selected.length - 1) : 0
  const edge = at > .5 ? 'right' : 'left'
  const offset = edge === 'right' ? `100% - ${at} * (100% - 28px) + var(--sp-2)` : `96px + ${at} * (100% - 124px) + var(--sp-2)`
  const beside = { [edge]: `calc(${offset})`, maxWidth: `calc(100% - (${offset}))` }
  const describe = !selected ? t(key('empty')) : !selected.point ? `${fmtMonth(selected.month)}; ${t(key('missingMonth'))}` : [fmtMonth(selected.month), ...rows.map(s => `${name(s.key)}: ${s.amount}`)].join('; ')
  const active = interaction?.revision === revision && interaction.month === selectedMonth
  const hide = () => setInteraction(old => old?.shown ? { ...old, shown: false } : old)
  // the history's labels go back to the latest month once the pointer is gone; under a finger the choice stays
  const leave = () => {
    hide()
    const last = model.selected.at(-1)?.month
    if (!overview && last && !atEnd) onSelectMonth(last, 'pointer')
  }
  return <div className="capital-chart">
    {/* under a finger the tooltip would cover the line: on a phone the month is read above it, its rows always there so the chart does not jump */}
    {overview && phone && <div className="capital-chart__readout" aria-hidden="true">{date}{values}</div>}
    <div className="capital-chart__plot" role="group" aria-label={t(key('graph'))} aria-describedby={`${id}-help ${id}-details`} tabIndex={0} onPointerLeave={e => { if (e.pointerType !== 'touch') leave() }} onBlur={hide}
      onKeyDown={e => {
        if (e.key === 'Escape') { hide(); return }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const next = Math.max(0, Math.min(model.selected.length - 1, index + (e.key === 'ArrowLeft' ? -1 : 1)))
        const month = model.selected[next]?.month
        if (!month || month === selectedMonth) return
        setInteraction({ month, source: 'keyboard', shown: true, revision }); onSelectMonth(month, 'keyboard')
      }}>
      <span id={`${id}-help`} className="sr-only">{t(key('instructions'))}</span>
      <ThemedChart height={height} onEvents={events} onChartReady={ready} replaceMerge={REPLACE_SERIES} buildOption={() => {
        const shared = {
          animation: false, aria: { enabled: true, label: { description: describe } },
          tooltip: { trigger: 'axis', showContent: false, triggerOn: 'none' }, axisPointer: { triggerOn: 'mousemove|click' },
        }
        const months = model.selected.map(m => m.month)
        const pointer = { type: 'dashed', color: resolveColor('--text-3') }
        if (!overview) {
          const unit = [1e9, 1e6, 1e3].find(u => axis.max >= u * 10 || (axis.max >= u && u > 1e3)) ?? 1
          const assets = column('assets'), debts = column('debts')
          const gap = assets.map((v, i) => { const d = debts[i]; return v === null || d === null ? null : v - d })
          const line = (id: string, data: (number | null)[], token: string) => ({
            id, type: 'line', data: data.map((value, i) => ({ value, symbolSize: value !== null && data[i - 1] == null && data[i + 1] == null ? 5 : 0 })),
            symbol: 'circle', lineStyle: { width: 1.5, color: resolveColor(token) }, itemStyle: { color: resolveColor(token) }, z: 3,
          })
          // the fill between the lines: the debts as an undrawn base, and on it what is above them or below
          const fill = (id: string, data: (number | null)[], token?: string) => ({
            id, type: 'line', data, stack: 'gap', stackStrategy: 'all', symbol: 'none', silent: true, lineStyle: { width: 0 }, ...(token && { areaStyle: { color: resolveColor(token), opacity: 1 } }),
          })
          return {
            ...shared,
            grid: { ...AXIS, right: readCssPx('--fs-meta', 12) * 11 },
            xAxis: { type: 'category', boundaryGap: false, data: months,
              axisLabel: { formatter: fmtDate, hideOverlap: true, showMinLabel: true, showMaxLabel: true, alignMinLabel: 'left', alignMaxLabel: 'right', interval: (i: number, ym: string) => i === 0 || i === months.length - 1 || ym.endsWith('-01') },
              axisPointer: { show: !atEnd, snap: false, lineStyle: pointer, label: { show: true, formatter: ({ value }: { value: string }) => fmtDate(value), color: resolveColor('--text-1'), backgroundColor: resolveColor('--raised') } } },
            yAxis: { type: 'value', min: axis.min, max: axis.max, interval: axis.step, axisLabel: { formatter: (v: number) => hidden ? PRIVACY_MASK : fmtNum(v / unit, 2) } },
            series: [
              fill('fill-base', debts), fill('fill', gap.map(v => v === null ? null : Math.max(0, v)), '--primary-8'), fill('fill-under', gap.map(v => v === null ? null : Math.min(0, v)), '--bar-soft'),
              line('assets', assets, '--text-2'), ...(owes ? [line('debts', debts, '--chart-3')] : []),
            ],
          }
        }
        const data = column('capital'), last = data.findLastIndex(v => v !== null)
        const years = model.selected.length > 24
        const axisLine = { show: true, onZero: false, lineStyle: { color: resolveColor('--text-3') } }
        const color = resolveColor('--chart-1')
        return {
          ...shared,
          // right: room for half of the last month's label, centred on the plot's right edge (boundaryGap: false)
          grid: { left: 4, right: 28, top: 16, bottom: 8, containLabel: true },
          xAxis: { axisLine, splitLine: { show: true, lineStyle: { color: resolveColor('--rule'), type: 'dashed' } }, type: 'category', boundaryGap: false, data: months, axisLabel: { formatter: years ? (ym: string) => ym.slice(0, 4) : fmtDate, hideOverlap: true, interval: years ? (_: number, ym: string) => ym.endsWith('-01') : 'auto', showMaxLabel: true },
            axisPointer: { show: true, snap: false, label: { show: false }, lineStyle: pointer } },
          yAxis: { axisLine, type: 'value', scale: true, splitNumber: 5, min: last < 0 ? 0 : null, max: last < 0 ? 1 : null, axisLabel: { show: last >= 0, formatter: (v: number) => hidden ? PRIVACY_MASK : fmtCompact(v) } },
          series: [{ id: 'capital', name: name('capital'), type: 'line', smooth: false, connectNulls: false, showSymbol: true, symbol: 'emptyCircle', lineStyle: { width: 2, color }, itemStyle: { color },
            data: data.map((value, i) => ({ value, symbolSize: value !== null && i === last ? 7 : 0 })) }],
        }
      }} />
      {!overview && <div className="capital-chart__ends" aria-hidden="true">{keys.map((k, i) => {
        const v = amountOf(k)
        return <p key={k} className={`capital-chart__end capital-chart__end--${k}`} style={{ top: labelAt[i] }}>{name(k)}<b>{v === null ? '—' : hidden ? PRIVACY_MASK : fmtCompact(v, 1)}</b></p>
      })}</div>}
      {overview && !phone && active && interaction?.shown && <div className="capital-chart__tooltip" aria-hidden="true" style={beside}>{details}</div>}
    </div>
    <div id={`${id}-details`} className="sr-only" role="group" aria-label={t(key('selected'))}>{details}</div>
    <div className="sr-only" aria-live="polite" aria-atomic="true">{active && interaction?.source === 'keyboard' ? describe : ''}</div>
  </div>
}
