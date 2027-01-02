import { useTranslation } from 'react-i18next'
import type { RouteDef } from '../../routes'
import { PHONE, useMedia } from '../../lib/media'
import { navigate } from '../../lib/router'
import { Select } from '../../pages/admin/ui/Select'
import { RadioMenu } from '../ui/RadioMenu'

/** The drawer width of shell.css: while the menu is a closed drawer (or the phone sheet) the area's pages are drawn under its title; wider, the always-visible menu's second floor lists them */
const DRAWER = '(max-width: 1023px)'

/** Task areas use enabled route metadata; pages retain their own providers and leave guards. */
export function AreaNavigation({ path, routes }: { path: string; routes: RouteDef[] }) {
  const { t } = useTranslation()
  const drawer = useMedia(DRAWER)
  const phone = useMedia(PHONE)
  const current = routes.find(route => route.path === path)
  const area = current?.area ?? path
  const parent = routes.find(route => route.path === area)
  const children = routes.filter(route => route.area === area).sort((a, b) => a.order - b.order)
  if (!drawer || !parent || !children.length) return null
  const pages = [parent, ...children].map(route => ({ value: route.path, label: t(route.navigationTitle ?? (route === parent ? 'ux.summary' : route.title)) }))
  return <nav className="general-navigation" aria-label={t(parent.title)}>
    {phone
      ? <RadioMenu value={path} options={pages} onChange={to => navigate(to)} label={t('ux.areaNavigation')} triggerText={pages.find(p => p.value === path)?.label} />
      : <Select className="admin-select--navigation" aria-label={t('ux.areaNavigation')} value={path} onChange={e => navigate(e.target.value)}>
        {pages.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
      </Select>}
  </nav>
}
