import { useCallback, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { accountKey } from '../../domain/accounts'
import { monthOf, shiftMonth } from '../../domain/dates'
import type { FinanceSnapshot } from '../../domain/types'
import { Avatar } from '../../components/ui/Avatar'
import { Card } from '../../components/ui/Card'
import { ShowAll } from '../../components/ui/ShowAll'
import { capitalPresetRange, type CapitalHistoryPreset } from '../../lib/capitalHistory'
import { useDashboard } from '../../lib/dashboardState'
import { fmtInMonth, fmtMonth } from '../../lib/formatters'
import { signed } from '../../lib/pageHelpers'
import { ownerName } from '../../lib/ownerName'
import { usePrivacy } from '../../lib/privacy'
import { overviewComposition } from './capitalBalances'
import { ringModel, ringTarget, TICKS, type RingRow } from './ringModel'
import { rowIcon } from './rowIcons'
import '../../styles/capital-ring.css'

const key = (name: string) => `pages.overview.balances.${name}`
/** The ring in units of its 400-wide box: assets outside, debts inside */
const OUTER = [138, 186] as const, INNER = [104, 128] as const

const point = (r: number, degrees: number) => [r * Math.cos(degrees * Math.PI / 180), r * Math.sin(degrees * Math.PI / 180)] as const
const ticksPath = ([r1, r2]: readonly [number, number], from: number, count: number) => Array.from({ length: count }, (_, i) => {
  const angle = from + (i + .5) * 360 / TICKS
  return `M${point(r1, angle).map(v => v.toFixed(2)).join(' ')}L${point(r2, angle).map(v => v.toFixed(2)).join(' ')}`
}).join('')

/** A year of an account in one line; nothing with fewer than two balances */
function Sparkline({ values, months, tone }: { values: (number | null)[]; months: string[]; tone: string }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const known = values.flatMap((value, index) => value === null ? [] : [{ value, index }])
  const first = known.at(0), last = known.at(-1)
  if (known.length < 2 || !first || !last) return null
  const low = Math.min(...known.map(p => p.value)), high = Math.max(...known.map(p => p.value))
  const coords = known.map(({ index, value }) => ({ index, x: 2 + 92 * index / (months.length - 1), y: high === low ? 14 : 26 - (value - low) / (high - low) * 24 }))
  const path = coords.map(({ x, y, index }, i) => (coords[i - 1]?.index === index - 1 ? 'L' : 'M') + x + ',' + y).join(' ')
  const label = t('pages.overview.ledger.trendRange', { from: fmtMonth(months[first.index]), start: fmt(first.value), to: fmtMonth(months[last.index]), end: fmt(last.value) })
  return <svg className="capital-row__trend" viewBox="0 0 96 28" role="img" aria-label={label} style={{ stroke: `var(${tone})`, fill: `var(${tone})` }}>
    <title>{label}</title>
    <path d={path} fill="none" />
    {coords.filter(({ index }) => values[index - 1] == null && values[index + 1] == null).map(p => <circle key={p.index} cx={p.x} cy={p.y} r="1" />)}
  </svg>
}

interface Wire { id: string; tone: string; paths: string[]; x: number; y: number }

/** Three hairlines from a row to its segment, for the segments that face the list */
function wiresOf(flow: HTMLElement, rows: RingRow[]): Wire[] {
  const dial = flow.querySelector('.capital-dial')?.getBoundingClientRect()
  const box = flow.getBoundingClientRect()
  if (!dial?.width) return []
  const unit = dial.width / 400
  return rows.flatMap(row => {
    const angle = ringTarget(row)
    const item = flow.querySelector(`li[data-row="${CSS.escape(row.id)}"]`)?.getBoundingClientRect()
    if (!row.ticks || !item || Math.cos(angle * Math.PI / 180) > .3) return []
    const [px, py] = point((row.kind === 'loan' ? INNER : OUTER)[1] + 4, angle)
    const x = item.right - box.left, y = item.top + item.height / 2 - box.top
    const endX = dial.left - box.left + dial.width / 2 + px * unit, endY = dial.top - box.top + dial.height / 2 + py * unit
    const bend = (endX - x) * .55
    return [{ id: row.id, tone: row.tone, x: endX, y: endY, paths: [-3, 0, 3].map(o => `M${x} ${y + o}C${x + bend} ${y + o} ${endX - bend} ${endY} ${endX} ${endY}`) }]
  })
}

interface Props {
  snapshot: FinanceSnapshot
  owner: string | null
  preset: CapitalHistoryPreset
  /** Net worth of the last closed month; null: some balance is unknown */
  net: number | null
  change: number | null
}

/** What net worth is made of: a row per holding and loan, joined to its share of the ring; the totals by type under them */
export function CapitalRing({ snapshot, owner, preset, net, change }: Props) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const { hidden } = usePrivacy()
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const [wires, setWires] = useState<Wire[]>([])
  const { rows, count, foldable, scale } = useMemo(() => ringModel(snapshot, owner, expanded), [snapshot, owner, expanded])
  const range = capitalPresetRange(snapshot.history, preset)
  const months: string[] = []
  if (range) for (let m = range.from; m <= range.to; m = shiftMonth(m, 1)) months.push(m)
  const history = useMemo(() => new Map(snapshot.balanceHistory.map(p => [p.month, new Map(p.accounts.map(a => ['account' + accountKey(a.name, a.member), a.valueBase]))])), [snapshot.balanceHistory])
  // shares would give the amounts away: with the amounts hidden the ring is bare
  const drawn = scale !== null && !hidden

  const flow = useCallback((el: HTMLDivElement | null) => {
    if (!el || !drawn || typeof ResizeObserver === 'undefined') { setWires([]); return }
    const observer = new ResizeObserver(() => setWires(wiresOf(el, rows)))
    observer.observe(el)
    // a long name wraps when the font arrives, and the rows under it move
    for (const row of el.querySelectorAll('li')) observer.observe(row)
    return () => observer.disconnect()
  }, [rows, drawn])

  const composition = overviewComposition(snapshot, owner)
  if (!snapshot.capital || !composition) return null
  const end = monthOf(snapshot.capital.date)
  const money = (amount: number | null) => amount === null ? '—' : fmt(amount)
  const { parts, assets, debts } = composition
  const totals: [string, number | null][] = [
    [t(key('cash')), parts.cash], [t(key('investments')), parts.investments], [t('accounts.class.real_estate'), parts.property],
    ...(parts.other === 0 ? [] : [[t('accounts.class.other'), parts.other] as [string, number | null]]),
    [t(key('assets')), assets], [t(key('debts')), debts],
  ]
  const figure = money(net)
  const lit = (id: string) => hot === id ? 'is-hot' : undefined
  return <Card className="card--p capital">
    <div className="panel-head">
      <h2 className="panel-title">{t(key('composition'))}</h2>
      <p className="note">{t(key('ringNote'))}{drawn && ` ${t(key(scale === 'debts' ? 'tickDebts' : debts ? 'tick' : 'tickNoDebts'))}`}</p>
    </div>
    <div ref={flow} className={`capital__flow${hot ? ' capital__flow--dim' : ''}`} onPointerLeave={() => setHot(null)}
      onPointerOver={e => setHot((e.target as Element).closest('[data-row]')?.getAttribute('data-row') ?? null)}>
      <div>
        {!rows.length && <p className="note">{t('pages.overview.ledger.noAccounts')}</p>}
        <ul id={listId} className="row-list">{rows.map(row => {
          const name = row.rest ? t(key(row.kind === 'loan' ? 'restLoans' : 'rest'), { total: row.rest }) : row.name
          const values = months.map(m => m === end ? row.value : history.get(m)?.get(row.id) ?? null)
          return <li key={row.id} data-row={row.id} className={`row-list__row capital-row${hot === row.id ? ' is-hot' : ''}`}>
            <Avatar icon={rowIcon(row.type)} color={row.kind === 'loan' ? 'debt' : 'primary'} size="md" />
            <div className="row-list__text"><strong>{name}</strong>{owner === null && !row.rest && <span className="note">{row.member ? ownerName(row.member) : t('pages.netWorth.noMember')}</span>}</div>
            {!hidden && !row.rest && <Sparkline values={values} months={months} tone={row.tone} />}
            <p className="row-list__value">
              {row.value === null ? t('common.noData') : row.kind === 'loan' ? signed(-row.value, fmt) : fmt(row.value)}
              {row.delta !== null && <span className="note">{row.delta === 0 ? t('pages.overview.ledger.unchanged') : signed(row.delta, fmt)}</span>}
            </p>
          </li>
        })}</ul>
        {foldable && <ShowAll expanded={expanded} onToggle={() => { setExpanded(!expanded); setHot(null) }} controls={listId} label={t(key('showAll'), { total: count })} />}
      </div>
      <div className="capital-dial">
        <svg viewBox="-200 -200 400 400" aria-hidden="true">
          {(!drawn || scale === 'debts') && <path className="capital-dial__track" d={ticksPath(OUTER, 0, TICKS)} />}
          {drawn && rows.filter(r => r.ticks > 0).map(r => <path key={r.id} data-row={r.id} className={lit(r.id)} d={ticksPath(r.kind === 'loan' ? INNER : OUTER, r.from, r.ticks)}
            style={{ stroke: `var(${r.tone})`, strokeWidth: r.kind === 'loan' ? 4.5 : 6 }} />)}
        </svg>
        <div className="capital-dial__center">
          <span className="note">{t(key(owner === null ? 'familyCapital' : 'personalCapital'))}</span>
          <strong style={{ fontSize: `min(8.25cqi, ${(95 / figure.length).toFixed(2)}cqi)` }}>{figure}</strong>
          {change !== null && <span className="note">{signed(change, fmt)} {fmtInMonth(end)}</span>}
        </div>
      </div>
      <svg className="capital__wires" aria-hidden="true">{wires.map(w => <g key={w.id} className={lit(w.id)} style={{ stroke: `var(${w.tone})` }}>
        {w.paths.map(d => <path key={d} d={d} />)}<circle cx={w.x} cy={w.y} r="4" />
      </g>)}</svg>
    </div>
    <dl className="capital__totals">{totals.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{money(value)}</dd></div>)}</dl>
  </Card>
}
