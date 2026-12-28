import { QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { RemindersBlock } from '../../../src/modules/reminders/RemindersBlock'
import type { RemindersView } from '../../../src/domain/api'
import { jsonResponse as json } from '../../helpers/http'
import { ru, withLanguage } from '../../helpers/i18n'
import { resetAuth, setAuth } from '../../../src/lib/authState'
import { renderAdmin } from '../../helpers/render'

const base: RemindersView = {
  recipients: [], configured: true, linked: false, openMonths: ['2031-09'], next: null,
  settings: { enabled: false, startDay: 3, hour: 10, timezone: 'UTC', chatTitle: null, lastSentAt: null, lastError: null },
}

/** GET /api/reminders returns the view; a write goes to onWrite (returns a new view or throws). Returns the list of writes. */
function stub(view: RemindersView, onWrite?: (url: string, method: string, body: unknown) => RemindersView) {
  const calls: { url: string; method: string; body?: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    if (method === 'GET') return json(view)
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push(body === undefined ? { url, method } : { url, method, body })
    try { return json(onWrite ? onWrite(url, method, body) : view) } catch (e) { return json({ error: (e as Error).message }, 400) }
  }))
  return calls
}

const renderBlock = () => renderAdmin(<RemindersBlock />)
/** The fields of the schedule are on the screen only while reminders are on */
const turnOn = async () => fireEvent.click(await screen.findByRole('switch', { name: 'Remind about unclosed months' }))

/** Moscow in Russian, by Node's own full Intl data */
const moscow = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', timeZoneName: 'shortGeneric' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName')!.value

describe('Reminders block without manage', () => {
  afterEach(() => resetAuth())

  it('shows the state line only, no settings form', async () => {
    stub({ ...base, linked: true })
    setAuth({ me: { name: 'Robin', rights: { edit: true, manage: false } } })
    renderBlock()
    expect(await screen.findByText(/reminders/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})

describe('Reminders block', () => {




  it('offers days 1–15 only and saves the schedule', async () => {
    const calls = stub(base, (_u, _m, body) => ({ ...base, settings: { ...base.settings, ...(body as object) } }))
    renderBlock()
    await turnOn()
    const day = await screen.findByRole('combobox', { name: 'From day' })
    expect(within(day).getAllByRole('option').map(o => o.textContent)).toEqual(Array.from({ length: 15 }, (_, i) => String(i + 1)))
    fireEvent.change(day, { target: { value: '5' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'At' }), { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({ url: '/api/reminders', method: 'PUT', body: { enabled: true, startDay: 5, hour: 9 } })
    expect(screen.getByText('Repeats every day until the month is closed')).toBeInTheDocument()
  })
  it('suggests the browser’s time zone before anything was saved', async () => {
    stub(base)
    renderBlock()
    await turnOn()
    expect(await screen.findByRole('combobox', { name: 'Time zone' })).toHaveValue(Intl.DateTimeFormat().resolvedOptions().timeZone)
  })
  it('names a zone by its place and offset; an abbreviation or an unknown zone falls back to what is stored', async () => {
    stub({ ...base, settings: { ...base.settings, enabled: true, timezone: 'Nowhere/Land' } })
    const { unmount } = renderBlock()
    const zone = await screen.findByRole('combobox', { name: 'Time zone' })
    const label = (value: string) => zone.querySelector(`option[value="${value}"]`)?.textContent
    expect(label('America/New_York')).toMatch(/^New York, UTC\u2212[45]$/)
    expect(label('America/St_Johns')).toMatch(/, UTC\u2212[23]:30$/)
    expect(label('UTC')).toBe('UTC')
    expect(label('Nowhere/Land')).toBe('Nowhere/Land')
    expect(zone).toHaveValue('Nowhere/Land')
    unmount()
    await withLanguage('ru-RU', async () => {
      renderBlock()
      const field = await screen.findByRole('combobox', { name: ru('modules.reminders.timezone') })
      expect(field.querySelector('option[value="Europe/Moscow"]')?.textContent).toBe(`${moscow}, UTC+3`)
    })
  })
  it('takes the translated place from the long name where the browser answers with the English city, as Chromium does', async () => {
    const real = Intl.DateTimeFormat.prototype.formatToParts
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockImplementation(function (this: Intl.DateTimeFormat, date) {
      const { timeZone, timeZoneName } = this.resolvedOptions()
      const parts = real.call(this, date)
      return timeZoneName === 'shortGeneric' ? parts.map(p => (p.type === 'timeZoneName' ? { ...p, value: timeZone.split('/').at(-1)!.replaceAll('_', ' ') } : p)) : parts
    })
    try {
      stub({ ...base, settings: { ...base.settings, enabled: true, timezone: 'Europe/Moscow' } })
      await withLanguage('ru-RU', async () => {
        renderBlock()
        const field = await screen.findByRole('combobox', { name: ru('modules.reminders.timezone') })
        const label = (value: string) => field.querySelector(`option[value="${value}"]`)?.textContent
        expect(label('Europe/Moscow')).toBe(`${moscow}, UTC+3`)
        // both are Eastern America: the later one says its city
        expect(label('America/New_York')).toMatch(/ \(New York\), UTC\u2212[45]$/)
      })
    } finally { spy.mockRestore() }
  })
  it('off, shows the switch alone and keeps the saved schedule when it is switched off', async () => {
    const saved = { ...base.settings, enabled: true, startDay: 7, hour: 21, timezone: 'Asia/Tokyo' }
    const calls = stub({ ...base, linked: true, settings: saved }, (_u, _m, body) => ({ ...base, linked: true, settings: { ...saved, ...(body as object) } }))
    renderBlock()
    expect(await screen.findByRole('combobox', { name: 'From day' })).toHaveValue('7')
    await turnOn()
    expect(screen.queryByRole('combobox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].body).toEqual({ enabled: false, startDay: 7, hour: 21, timezone: 'Asia/Tokyo' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
    expect(screen.queryByText('Reminders are off')).toBeNull()
    await turnOn()
    expect(screen.getByRole('combobox', { name: 'At' })).toHaveValue('21')
    expect(screen.getByRole('combobox', { name: 'Time zone' })).toHaveValue('Asia/Tokyo')
  })
  it('keeps the time of the zone current while the page stays open', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2031-09-10T12:00:10Z'))
    try {
      stub(base)
      renderBlock()
      await turnOn()
      const zone = await screen.findByRole('combobox', { name: 'Time zone' })
      fireEvent.change(zone, { target: { value: 'Asia/Tashkent' } })
      expect(screen.getByText('Now 17:00 there')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(60_000) })
      expect(screen.getByText('Now 17:01 there')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
  it('says when the last reminder went out and when the next one is due', async () => {
    stub({ ...base, linked: true, openMonths: ['2031-09'], next: { date: '2031-10-04', hour: 10, minute: 0 }, settings: { ...base.settings, enabled: true, timezone: 'Europe/Moscow', lastSentAt: '2031-10-03T07:05:00Z' } })
    renderBlock()
    expect(await screen.findByText(/Last reminder: October 3, 10:05\./)).toBeInTheDocument()
    expect(screen.getByText(/Next: October 4 at 10:00/)).toBeInTheDocument()
  })
  it('shows why the last attempt failed', async () => {
    stub({ ...base, linked: true, settings: { ...base.settings, enabled: true, lastError: { code: 'telegram.external', params: { detail: 'Forbidden: bot was blocked by the user' } } } })
    renderBlock()
    expect(await screen.findByText(/The last send failed: Forbidden: bot was blocked by the user\./)).toBeInTheDocument()
  })
  it('words a stored error code in the UI language, not in the message language', async () => {
    const failed = { ...base, linked: true, settings: { ...base.settings, enabled: true, lastError: { code: 'telegram.unavailable' } } }
    stub(failed)
    const { unmount } = renderBlock()
    expect(await screen.findByText(/The last send failed: Telegram is unavailable\./)).toBeInTheDocument()
    unmount()
    await withLanguage('ru-RU', async () => {
      stub(failed)
      const { unmount: done } = renderBlock()
      expect(await screen.findByText(ru('modules.reminders.lastError', { error: ru('errors.telegram.unavailable') }), { exact: false })).toBeInTheDocument()
      done()
    })
  })
  it.each([['a code that names a group', 'reminders'], ['a code this build does not know', 'nope']])('falls back to the plain failure for %s', async (_name, code) => {
    stub({ ...base, linked: true, settings: { ...base.settings, enabled: true, lastError: { code } } })
    renderBlock()
    expect(await screen.findByText('The last send failed: Could not send.')).toBeInTheDocument()
  })
  it('says there is nothing to remind about when every month is closed', async () => {
    stub({ ...base, linked: true, settings: { ...base.settings, enabled: true }, openMonths: [], next: null })
    renderBlock()
    expect(await screen.findByText('All months are closed. Nothing to remind about')).toBeInTheDocument()
  })



  it('refuses to save a broken stored zone until another is chosen, but lets reminders be switched off', async () => {
    const broken = { ...base, linked: true, settings: { ...base.settings, enabled: true, timezone: 'Nowhere/Land' } }
    const calls = stub(broken)
    renderBlock()
    const zone = await screen.findByRole('combobox', { name: 'Time zone' })
    fireEvent.change(screen.getByRole('combobox', { name: 'At' }), { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/Unknown time zone/)).toBeInTheDocument()
    expect(zone).toHaveAttribute('aria-invalid', 'true')
    expect(calls).toEqual([])
    fireEvent.change(zone, { target: { value: 'Asia/Tokyo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].body).toMatchObject({ timezone: 'Asia/Tokyo' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
    await turnOn()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(calls[1].body).toMatchObject({ enabled: false, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })
  })

  it('names the zone next to the time of the next reminder and marks unsaved changes', async () => {
    stub({ ...base, linked: true, next: { date: '2031-10-04', hour: 10, minute: 0 }, settings: { ...base.settings, enabled: true, timezone: 'Europe/Moscow' } })
    renderBlock()
    expect(await screen.findByText(/Next: October 4 at 10:00 \(Moscow Time, UTC\+3\)/)).toBeInTheDocument()
    expect(screen.queryByText('The schedule has unsaved changes')).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: 'At' }), { target: { value: '12' } })
    expect(screen.getByText('The schedule has unsaved changes')).toBeInTheDocument()
  })

  it('survives a broken time zone stored in the database', async () => {
    stub({ ...base, linked: true, settings: { ...base.settings, enabled: true, timezone: 'Nowhere/Land', lastSentAt: '2031-10-03T07:05:00Z' } })
    renderBlock()
    expect(await screen.findByRole('combobox', { name: 'Time zone' })).toBeInTheDocument()
  })

  it('says so when the settings cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'boom' }, 500)))
    renderBlock()
    expect(await screen.findByText('Could not load the reminder settings')).toBeInTheDocument()
  })

  it('keeps the settings when a later read fails', async () => {
    stub({ ...base, linked: true, settings: { ...base.settings, enabled: true } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderAdmin(<RemindersBlock />, { client })
    expect(await screen.findByRole('combobox', { name: 'Time zone' })).toBeInTheDocument()
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'boom' }, 500)))
    await act(() => client.refetchQueries())
    await waitFor(() => expect(client.getQueryState(['admin', 'reminders'])?.status).toBe('error'))
    await act(async () => {})
    expect(screen.getByRole('combobox', { name: 'Time zone' })).toBeInTheDocument()
    expect(screen.queryByText('Could not load the reminder settings')).not.toBeInTheDocument()
  })

  it('a failed read does not show settings cached on an earlier visit', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(['admin', 'reminders'], { ...base, linked: true }, { updatedAt: Date.now() - 60_000 })
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'boom' }, 500)))
    renderAdmin(<RemindersBlock />, { client })
    expect(await screen.findByText('Could not load the reminder settings')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })
})

 it('allows preparing the schedule before connecting a bot and cancels a draft', async () => {
   const calls = stub({ ...base, configured: false })
   renderBlock()
   await turnOn()
   fireEvent.change(await screen.findByRole('combobox', { name: 'From day' }), { target: { value: '7' } })
   fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
   expect(screen.queryByRole('combobox')).toBeNull()
   await turnOn()
   expect(screen.getByRole('combobox', { name: 'From day' })).toHaveValue('3')
   fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
   expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
   expect(calls).toEqual([])
 })
