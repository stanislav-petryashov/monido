import { createElement } from 'react'
import { IconCalendarCheck } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link } from '../ui/Link'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonth } from '../../lib/formatters'
import { useSnapshot } from '../../lib/useFinanceData'
import { useClientModules, type TodoItem } from '../../modules/client'
import type { RouteDef } from '../../routes'

interface SecondFloorProps {
  path: string
  /** Menu items: the core and the modules */
  routes: RouteDef[]
  /** Called when a row is chosen: the drawer and the phone sheet close, as they do for a tile */
  onNavigate?: () => void
}

/** A row of the floor: icon and label; the current page is marked */
function Row({ to, icon, label, current, onNavigate }: Pick<TodoItem, 'to' | 'icon' | 'label'> & { current: boolean; onNavigate?: () => void }) {
  return (
    <Link to={to} className="sidebar__row" aria-current={current ? 'page' : undefined} title={label} onClick={onNavigate}>
      {createElement(icon, { size: 18, stroke: 1.75, 'aria-hidden': true })}
      <span className="sidebar__label">{label}</span>
    </Link>
  )
}

/** Under "To do": one row per open month (the core), then every module's rows in module order; nothing at all when there is nothing to do */
function TodoFloor({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const snapshot = useSnapshot().data
  const modules = useClientModules()
  if (!snapshot) return null
  const items: TodoItem[] = [
    ...snapshot.asOf.openMonths.map(month => ({ key: `close-${month}`, to: '/close', icon: IconCalendarCheck, label: t('nav.todoClose', { month: fmtMonth(month) }) })),
    ...modules.flatMap(m => m.overview?.todo?.(snapshot, t, fmt) ?? []),
  ]
  if (items.length === 0) return null
  return (
    <nav className="sidebar__floor" aria-label={t('nav.todoTitle')}>
      <p className="sidebar__floor-title" aria-hidden="true">{t('nav.todoTitle')}</p>
      {items.map(item => <Row key={item.key} to={item.to} icon={item.icon} label={item.label} current={path === item.to} onNavigate={onNavigate} />)}
    </nav>
  )
}

/**
 * The menu's second floor: on Overview what needs doing (`TodoFloor`), under the tiles; elsewhere the pages of the current
 * area, opened under its tile, the parent first ("Summary"), the current one marked; an area without sub-pages adds no empty placeholder.
 */
export function SecondFloor({ path, routes, onNavigate }: SecondFloorProps) {
  const { t } = useTranslation()
  const current = routes.find(route => route.path === path)
  const area = current?.area ?? path
  if (area === '/') return <TodoFloor path={path} onNavigate={onNavigate} />
  const parent = routes.find(route => route.path === area)
  const children = routes.filter(route => route.area === area).sort((a, b) => a.order - b.order)
  if (!parent || children.length === 0) return null
  const settings = parent.section === 'settings'
  const label = t(settings ? 'routes.settings' : parent.title)
  return (
    <nav className="sidebar__floor sidebar__floor--area" aria-label={label}>
      <p className="sidebar__floor-title" aria-hidden="true">{label}</p>
      {[parent, ...children].map(route => (
        <Row key={route.path} to={route.path} icon={route.icon} current={path === route.path} onNavigate={onNavigate}
          label={t(route.navigationTitle ?? (route === parent ? 'ux.summary' : route.title))} />
      ))}
    </nav>
  )
}
