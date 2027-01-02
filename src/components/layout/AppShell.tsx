import { Suspense, createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import '../../styles/shell.css'
import { ErrorBoundary } from '../ErrorBoundary'
import { WarningsBanner } from '../WarningsBanner'
import { lazyWithChunks } from '../../i18n/lazyWithChunks'
import { navigate, useRoute } from '../../lib/router'
import { matchRoute, redirectFor, routesFor } from '../../routes'
import { useAuth } from '../../lib/authState'
import { requestPageFocus } from '../../lib/pageFocus'
import { AreaMenuSlot } from '../../lib/filterRow'
import { PageTitle } from '../../lib/pageTitle'
import { PHONE, onMediaChange, useMedia } from '../../lib/media'
import { bannerWarnings } from '../../lib/snapshotSelectors'
import { useWarnings } from '../../lib/useFinanceData'
import { AreaNavigation } from './AreaNavigation'
import { BottomBar } from './BottomBar'
import { CurrencySwitch } from './CurrencySwitch'
import { Freshness } from './Freshness'
import { NotFound } from './NotFound'
import { Sidebar } from './Sidebar'
import { TitleRow } from './TitleRow'
import { Loading } from '../ui/Loading'

// every Records and Settings screen is drawn inside DataPage, so their texts (the `records` locale chunk) load with it
const DataPage = lazyWithChunks(() => import('../../pages/admin/DataPage').then(m => ({ default: m.DataPage })), 'records')


/** Under the title row of a dashboard page: the remarks that distort the totals; the rest are behind the row's icon. */
function DistortingWarnings() {
  const warnings = useWarnings()
  return <WarningsBanner warnings={bannerWarnings(warnings.data ?? [])} />
}

/** The shell: menu + title row + the page of the current route. */
export function AppShell() {
  const { t } = useTranslation()
  const path = useRoute()
  const demo = useAuth().mode === 'demo'
  const routes = useMemo(() => routesFor({ demo }), [demo])
  const route = matchRoute(path, routes)
  // the query and the hash go along: an old bookmark keeps its month, its record or its card anchor
  const redirect = redirectFor(path + window.location.search + window.location.hash, routes)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [ownTitle, setOwnTitle] = useState<string | null>(null)
  const [areaMenuSlot, setAreaMenuSlot] = useState<HTMLElement | null>(null)
  const [recordActionSlot, setRecordActionSlot] = useState<HTMLDivElement | null>(null)
  /** Who opened the menu and from which page: closing it hands the focus back, unless a link in it led to another page */
  const drawerOpener = useRef<{ button: HTMLButtonElement; path: string } | null>(null)
  const phone = useMedia(PHONE)
  const shownPath = useRef<string | null>(null)

  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true })
  }, [redirect])

  useEffect(() => {
    if (redirect) return
    document.title = `${t(!route ? 'nav.notFound.title' : route.path === '/settings/general' ? 'ux.settingsGeneral' : route.title)} | ${t('app.title')}`
    // Compare with the previous path rather than a "first time" flag: StrictMode runs the effect twice.
    const previous = shownPath.current
    shownPath.current = path
    if (previous === null || previous === path) return
    window.scrollTo(0, 0)
    requestPageFocus()
  }, [route, path, redirect, t])

  // The sheet is the phone's only: close it when the window widens.
  useEffect(() => onMediaChange(PHONE, matches => { if (!matches) setDrawerOpen(false) }), [])

  const openDrawerFrom = useCallback((button: HTMLButtonElement) => {
    drawerOpener.current = { button, path }
    setDrawerOpen(true)
  }, [path])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  // after the commit, not in closeDrawer: the opener sits in the page, which is inert until then and refuses the focus
  useEffect(() => {
    if (drawerOpen) return
    const opener = drawerOpener.current
    drawerOpener.current = null
    // a link in the menu: the new page takes the focus, so that it is announced
    if (!opener || opener.path !== path) return
    // the bottom bar is gone if the window grew while the menu was open
    const target = opener.button.isConnected ? opener.button : document.getElementById('page-title')
    target?.focus()
  }, [drawerOpen, path])

  if (redirect) return null
  if (!route) return (
    <div className="shell">
      <Sidebar path={path} routes={routes} open={drawerOpen} onClose={closeDrawer} />
      <div className="shell__main" inert={drawerOpen}>
        <main className="shell__content">
          <TitleRow title={t('nav.notFound.title')} tools={false} />
          <NotFound />
        </main>
        {phone && <BottomBar path={path} routes={routes} moreOpen={drawerOpen} onMore={openDrawerFrom} />}
      </div>
    </div>
  )

  // the title names the page itself (Accounts on /accounts, not its area)
  const title = ownTitle ?? t(route.path === '/settings/general' ? 'ux.settingsGeneral' : route.title)
  const actionInTitle = route.actionInTitle === true
  const settingsArea = route.path === '/settings/general' || route.area === '/settings/general'
  const areaNavigation = <AreaNavigation path={path} routes={routes} />

  return (
    <div className="shell">
      <Sidebar path={path} routes={routes} open={drawerOpen} onClose={closeDrawer} />
      {/* inert: while the panel is open, the page behind it is unreachable by keyboard and screen reader */}
      <div className="shell__main" inert={drawerOpen}>
        <main className={settingsArea ? 'shell__content shell__content--general' : path === '/' ? 'shell__content shell__content--overview' : path === '/assets' ? 'shell__content shell__content--assets' : path === '/accounts' ? 'shell__content shell__content--accounts' : path === '/real-estate' ? 'shell__content shell__content--real-estate' : path === '/available-money' ? 'shell__content shell__content--available-money' : path === '/loans' ? 'shell__content shell__content--loans' : (path === '/advisor' || path === '/advisor/ask') ? 'shell__content shell__content--advisor' : path === '/health' ? 'shell__content shell__content--health' : path === '/goals' ? 'shell__content shell__content--goals' : path === '/cashflow/categories' ? 'shell__content shell__content--categories' : path === '/cashflow' ? 'shell__content shell__content--cashflow' : 'shell__content'}>
          {/* outside the route branch, the Suspense and the boundary: the title is there while a page loads or fails */}
          <TitleRow
            title={title}
            subtitle={(path === '/close' || settingsArea || route.noAmounts || route.subtitle === null) ? undefined : route.subtitle ? createElement(route.subtitle) : <Freshness overview={path === '/'} rate={path === '/' || path === '/assets'} />}
            primary={actionInTitle ? <div ref={setRecordActionSlot} className="page-action-slot" /> : route.primary ? createElement(route.primary) : null}
            actions={route.section === 'dashboard' && !route.noAmounts ? <CurrencySwitch /> : null}
          />
          <ErrorBoundary key={path}>
            {route.section === 'dashboard' ? (
              <>
                {areaMenuSlot ? createPortal(areaNavigation, areaMenuSlot) : areaNavigation}
                <DistortingWarnings />
                <Suspense fallback={<Loading />}>
                  <AreaMenuSlot.Provider value={setAreaMenuSlot}><div className="page-enter">{createElement(route.page)}</div></AreaMenuSlot.Provider>
                </Suspense>
              </>
            ) : (
              <Suspense fallback={<Loading />}>
                <PageTitle.Provider value={setOwnTitle}>
                  <DataPage screen={route.page} actionSlot={actionInTitle ? recordActionSlot : undefined}>{areaNavigation}</DataPage>
                </PageTitle.Provider>
              </Suspense>
            )}
          </ErrorBoundary>
        </main>
        {phone && <BottomBar path={path} routes={routes} moreOpen={drawerOpen} onMore={openDrawerFrom} />}
      </div>
    </div>
  )
}
