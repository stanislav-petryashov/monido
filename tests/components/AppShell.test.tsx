import { StrictMode } from 'react'
import { PHONE } from '../../src/lib/media'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { AppShell } from '../../src/components/layout/AppShell'
import { t } from '../../src/i18n/client'
import { routesFor } from '../../src/routes'
import { setAuth, resetAuth } from '../../src/lib/authState'
import { jsonResponse } from '../helpers/http'
import { renderWithSnapshot, testClient } from '../helpers/render'
import { makeSnapshot } from '../helpers/snapshot'
import { headerAction } from '../helpers/adminScreens'

// route titles belong to the route table (and to the modules); the tests read them from there
const title = (path: string) => t(path === '/settings/general' ? 'ux.settingsGeneral' : routesFor({ demo: false }).find(r => r.path === path)!.title)
const APP_TITLE = 'Monido'

function stubFetch() {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.startsWith('/api/admin/')) return jsonResponse({ rows: [], columns: [] })
    return jsonResponse({ error: 'unavailable' }, 503)
  }))
}

/** The whole shell: no snapshot in the cache, dashboard and notification providers as in App.tsx. */
function renderApp({ strict = false, client = testClient() } = {}) {
  return renderWithSnapshot(<AppShell />, undefined, { client, notify: true, wrapper: strict ? StrictMode : undefined })
}

beforeEach(() => {
  stubFetch()
  vi.stubGlobal('scrollTo', vi.fn())
  window.history.replaceState(null, '', '/')
})

describe('AppShell', () => {
  it('redirects the old /admin bookmark to accounts', async () => {
    window.history.replaceState(null, '', '/admin')
    renderApp()
    await waitFor(() => expect(window.location.pathname).toBe('/accounts'))
    await waitFor(() => expect(document.title).toBe(`${title('/accounts')} | ${APP_TITLE}`))
  })

  it('the old bookmark /goals/edit opens /goals', async () => {
    window.history.replaceState(null, '', '/goals/edit')
    renderApp()
    await waitFor(() => expect(window.location.pathname).toBe('/goals'))
    expect(await screen.findByRole('heading', { level: 1, name: title('/goals') })).toBeInTheDocument()
  })

  it('in the demo a reminders or advisor address is unknown and says so', async () => {
    setAuth({ mode: 'demo' })
    try {
      window.history.replaceState(null, '', '/settings/reminders')
      renderApp()
      expect(await screen.findByRole('heading', { level: 1, name: 'No such page' })).toBeInTheDocument()
      expect(window.location.pathname).toBe('/settings/reminders')
      expect(document.title).toBe(`No such page | ${APP_TITLE}`)
      expect(document.querySelector('[aria-current]')).toBeNull()
      fireEvent.click(screen.getByRole('link', { name: 'Open Overview' }))
      expect(await screen.findByRole('heading', { level: 1, name: title('/') })).toBeInTheDocument()
    } finally {
      resetAuth()
    }
  })

  it('sidebar navigation switches the page header and the tab title', async () => {
    renderApp()
    expect(await screen.findByRole('heading', { level: 1, name: title('/') })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: title('/assets') }))
    expect(await screen.findByRole('heading', { level: 1, name: title('/assets') })).toBeInTheDocument()
    expect(document.title).toBe(`${title('/assets')} | ${APP_TITLE}`)
  })

  it('the first visit to a lazily loaded data page focuses its heading', async () => {
    renderApp()
    await screen.findByRole('heading', { level: 1, name: title('/') })
    fireEvent.click(screen.getByRole('link', { name: title('/assets') }))
    fireEvent.click(await screen.findByRole('link', { name: title('/accounts') }))
    const h1 = await screen.findByRole('heading', { level: 1, name: title('/accounts') })
    await waitFor(() => expect(document.activeElement).toBe(h1))
  })

  it.each(routesFor({ demo: false }).filter(r => r.area).map(r => r.path))('the title row names the sub-page %s itself, not its area', async path => {
    window.history.replaceState(null, '', path)
    renderApp()
    expect(await screen.findByRole('heading', { level: 1, name: title(path) })).toBeInTheDocument()
  })

  it('on Accounts the title row reads «Accounts» with no line under it, and carries the add button', async () => {
    window.history.replaceState(null, '', '/accounts')
    renderWithSnapshot(<AppShell />, makeSnapshot(), { notify: true })
    expect(await screen.findByRole('heading', { level: 1, name: 'Accounts' })).toBeInTheDocument()
    expect(document.querySelector('.title-row__subtitle')).toBeNull()
    const add = await headerAction('Add account')
    expect(add.closest('.title-row')).not.toBeNull()
    expect(document.querySelectorAll('.page-action-slot')).toHaveLength(1)
    fireEvent.click(add)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('does not steal focus on the initial load, even in StrictMode', async () => {
    renderApp({ strict: true })
    await screen.findByRole('heading', { level: 1, name: title('/') })
    expect(document.activeElement).toBe(document.body)
  })

  it('scrolls to the top when switching pages', async () => {
    renderApp()
    await screen.findByRole('heading', { level: 1, name: title('/') })
    fireEvent.click(screen.getByRole('link', { name: title('/assets') }))
    await screen.findByRole('heading', { level: 1, name: title('/assets') })
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  describe('on a phone', () => {
    const phone = (matches: boolean) => vi.stubGlobal('matchMedia', vi.fn(() => ({ matches, addEventListener() {}, removeEventListener() {} })))
    afterEach(() => vi.unstubAllGlobals())

    it('has the bottom bar, whose More opens the menu and takes the focus back', async () => {
      phone(true)
      renderApp()
      await screen.findByRole('heading', { level: 1, name: title('/') })
      const more = screen.getByRole('button', { name: 'More' })
      fireEvent.click(more)
      expect(more).toHaveAttribute('aria-expanded', 'true')
      expect(document.querySelector('.shell__main')).toHaveAttribute('inert')
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(more).toHaveAttribute('aria-expanded', 'false')
      expect(more).toHaveFocus()
    })

    it('gives the focus back only once the page is no longer inert: a browser refuses it before that', async () => {
      phone(true)
      const { container } = renderApp()
      await screen.findByRole('heading', { level: 1, name: title('/') })
      const more = screen.getByRole('button', { name: 'More' })
      fireEvent.click(more)
      const inertAtFocus: boolean[] = []
      const focus = more.focus.bind(more)
      more.focus = () => { inertAtFocus.push(container.querySelector('.shell__main')!.hasAttribute('inert')); focus() }
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(inertAtFocus).toEqual([false])
    })

    it('leaves the focus on the new page after a link in the menu, not on the button that opened it', async () => {
      phone(true)
      renderApp()
      await screen.findByRole('heading', { level: 1, name: title('/') })
      fireEvent.click(screen.getByRole('button', { name: 'More' }))
      const assets = within(document.getElementById('app-sidebar')!).getByRole('link', { name: title('/assets') })
      fireEvent.click(assets)
      const heading = await screen.findByRole('heading', { level: 1, name: title('/assets') })
      await waitFor(() => expect(heading).toHaveFocus())
    })

    it('closes the menu when the window grows past a phone while it is open', async () => {
      const media = { matches: true, listeners: [] as ((e: { matches: boolean }) => void)[] }
      vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
        get matches() { return query === PHONE && media.matches },
        addEventListener: (_: string, listener: (e: { matches: boolean }) => void) => { if (query === PHONE) media.listeners.push(listener) },
        removeEventListener() {},
      })))
      const { container } = renderApp()
      await screen.findByRole('heading', { level: 1, name: title('/') })
      fireEvent.click(screen.getByRole('button', { name: 'More' }))
      expect(container.querySelector('.shell__main')).toHaveAttribute('inert')
      act(() => { media.matches = false; media.listeners.forEach(l => l({ matches: false })) })
      expect(container.querySelector('.shell__main')).not.toHaveAttribute('inert')
      expect(screen.getByRole('heading', { level: 1, name: title('/') })).toHaveFocus()
    })

    it('has no bottom bar on a wide screen', async () => {
      phone(false)
      renderApp()
      await screen.findByRole('heading', { level: 1, name: title('/') })
      expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
    })
  })
})
