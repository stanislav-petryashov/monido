import { useTranslation } from 'react-i18next'
import type { IncomeFlow } from '../../domain/incomeFlow'
import { wrapChartText } from '../../components/charts/chartText'
import { useChartFrame } from '../../components/charts/useChartFrame'
import { FactList } from '../../components/cards/FactList'
import { Chip } from '../../components/ui/Chip'
import { round1 } from '../../components/charts/chartFrame'
import { fmtPct } from '../../lib/formatters'

type Flow = Exclude<IncomeFlow, { problem: string }>
interface Side { name: string; lines: string[]; note: string; amount: number; tone: string; share: number | null; oneOff?: boolean }

/** The least height of the picture and the part of it that stands for the whole amount */
const MIN_HEIGHT = 340, BODY = 270
const BAR = 10, GAP = 12, LINE = 17
/** The line above the picture that names its middle bar */
const CAPTION = 24
/** The room of the names on each side; narrower than HALF there is none on the left */
const LEFT = 178, RIGHT = 190, HALF = 560

/** Each bar in the middle of a slot that holds its name, the slots spread over the height */
function spread(sides: Side[], total: number, height: number) {
  const slots = sides.map(s => ({ h: s.amount / total * BODY, room: Math.max(s.amount / total * BODY, (s.lines.length + 1) * LINE + 8) }))
  const gap = slots.length > 1 ? (height - slots.reduce((n, s) => n + s.room, 0)) / (slots.length - 1) : 0
  let y = slots.length > 1 ? 0 : (height - slots[0].room) / 2
  return slots.map(({ h, room }) => { const at = { y: y + (room - h) / 2, h }; y += room + gap; return at })
}
const roomOf = (sides: Side[], total: number) => sides.reduce((n, s) => n + Math.max(s.amount / total * BODY, (s.lines.length + 1) * LINE + 8) + 4, 0)

/** A band between two bars, as wide at both ends as its amount */
const band = (x1: number, y1: number, x2: number, y2: number, h: number) => {
  const m = round1((x1 + x2) / 2), [a, b, c, d] = [y1, y2, y2 + h, y1 + h].map(round1)
  return `M${x1} ${a}C${m} ${a} ${m} ${b} ${x2} ${b}V${c}C${m} ${c} ${m} ${d} ${x1} ${d}Z`
}

/**
 * Where the money came from and where it went: the income by category flows into one bar, and from it to what was saved and
 * what it went on; a band is as thick as its amount. An overspent period has "Taken from savings" among its sources. In a
 * narrow column the sources are rows and the picture starts at the bar.
 */
export function MoneyFlow({ flow, fmt }: { flow: Flow; fmt: (v: number) => string }) {
  const { t } = useTranslation()
  const { ref, width: W } = useChartFrame<HTMLDivElement>(780)
  const half = W < HALF
  const overspent = Math.round(flow.net) < 0
  const rightRoom = half ? Math.min(RIGHT, W * .52) : RIGHT
  // a name's characters are about 7.6 units wide at its size; wrapChartText counts 12 for each
  const wrap = (name: string, room: number) => wrapChartText(name, (room - GAP) * 12 / 7.6)
  const sources = flow.sources.map((s): Side => {
    const name = s.key === 'category' ? s.name : t(s.key === 'savings' ? 'cashflowPage.flow.fromSavings' : 'cashflowPage.flow.incomeNotSplit')
    return { name, lines: wrap(name, LEFT), note: s.oneOff ? `${fmt(s.amount)}, ${t('cashflowPage.flow.oneOff')}` : fmt(s.amount), amount: s.amount, tone: s.key === 'savings' ? 'savings' : 'income', share: null, oneOff: s.oneOff }
  })
  const uses = flow.uses.map((u): Side => {
    const name = t({ saved: 'cashflowPage.flow.saved', loans: 'cashflowPage.expenses.loan', mandatory: 'cashflowPage.expenses.mandatory', optional: 'cashflowPage.expenses.optional', notSplit: 'cashflowPage.expenses.unallocated' }[u.key])
    const note = u.share === null ? fmt(u.amount) : `${fmt(u.amount)}, ${fmtPct(u.share, { preserveNonzero: true })}`
    return { name, lines: wrap(name, rightRoom), note, amount: u.amount, tone: u.key, share: u.share }
  })
  const H = Math.ceil(Math.max(MIN_HEIGHT, half ? 0 : roomOf(sources, flow.total), roomOf(uses, flow.total)))
  const top = (H - BODY) / 2
  const rx = Math.round(W - rightRoom - BAR), lx = LEFT, mx = half ? 0 : Math.round((lx + rx) / 2)
  const list = (sides: Side[]) => sides.map(s => `${s.name} ${s.note}`).join('; ')

  // each side's places, and where its band meets the middle bar: the amounts above it stacked from the bar's top
  const place = (sides: Side[]) => spread(sides, flow.total, H).map((at, i) => (
    { ...sides[i], ...at, mid: top + sides.slice(0, i).reduce((n, s) => n + s.amount, 0) / flow.total * BODY }))
  const left = half ? [] : place(sources)
  const right = place(uses)
  const label = (s: Side & { y: number; h: number }, x: number, anchor: 'start' | 'end') => {
    const y = s.y + s.h / 2 - (s.lines.length * LINE) / 2 + 5
    return (
      <text textAnchor={anchor}>
        {s.lines.map((line, i) => <tspan key={i} className="cf-flow__name" x={x} y={round1(y + i * LINE)}>{line.trim()}</tspan>)}
        <tspan x={x} y={round1(y + s.lines.length * LINE)}>{s.note}</tspan>
      </text>
    )
  }
  return (
    <div ref={ref} className="cf-flow">
      {half && <FactList rows={sources.map(s => ({ key: s.name, label: s.oneOff ? <>{s.name} <Chip>{t('cashflowPage.flow.oneOff')}</Chip></> : s.name, value: fmt(s.amount) }))} />}
      <svg viewBox={half ? `0 0 ${round1(W)} ${H}` : `0 -${CAPTION} ${round1(W)} ${H + CAPTION}`} role="img" aria-label={t('cashflowPage.flow.describe', { sources: list(sources), uses: list(uses) })}>
        {left.map(s => (
          <g key={s.name}>
            <path className={`cf-flow__band cf-flow__band--${s.tone}`} d={band(lx + BAR, s.y, mx, s.mid, s.h)} />
            <rect className="cf-flow__end" x={lx} y={round1(s.y)} width={BAR} height={round1(Math.max(2, s.h))} rx={2} />
            {label(s, lx - GAP, 'end')}
          </g>
        ))}
        {right.map(s => (
          <g key={s.name}>
            <path className={`cf-flow__band cf-flow__band--${s.tone}`} d={band(mx + BAR, s.mid, rx, s.y, s.h)} />
            <rect className={s.tone === 'saved' ? 'cf-flow__end cf-flow__end--saved' : 'cf-flow__end'} x={rx} y={round1(s.y)} width={BAR} height={round1(Math.max(2, s.h))} rx={2} />
            {label(s, rx + BAR + GAP, 'start')}
          </g>
        ))}
        <rect className="cf-flow__whole" x={mx} y={top} width={BAR} height={BODY} rx={2} />
        {!half && <text className="cf-flow__name" x={mx + BAR / 2} y={12 - CAPTION} textAnchor="middle">{t(overspent ? 'cashflowPage.flow.wentOut' : 'cashflowPage.flow.cameIn', { amount: fmt(flow.total) })}</text>}
      </svg>
    </div>
  )
}
