import { PageError } from '../../components/PageError'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { Loading } from '../../components/ui/Loading'
import { useEffect, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Translate } from '../../i18n/core'
import { currentLanguage, errorMessage } from '../../i18n/client'
import { START_DAY_MAX, isTimezone, localTime, type Schedule } from './domain'
import { fmtDay } from '../../lib/formatters'
import { useToast } from '../../lib/notifyState'
import type { RemindersView } from '../../domain/api'
import { remindersQuery } from './remindersQuery'
import { Switch } from '../../components/ui/Switch'
import { Notice } from '../../components/ui/Notice'
import { Field } from '../../pages/admin/ui/Field'
import { apiSend } from '../../lib/api'
import { useCan } from '../../lib/rights'
import { Select } from '../../pages/admin/ui/Select'

const DAYS = Array.from({ length: START_DAY_MAX }, (_, i) => i + 1)
const HOURS = Array.from({ length: 24 }, (_, i) => i)
const clock = (hour: number, minute = 0) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

/** Zones the browser knows: the options of the field; an old browser offers only the family's own zone and the device's. */
const ZONES: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** “October 3, 10:05” in the schedule's time zone — not the browser's; nothing with a broken zone. */
function sentAt(iso: string, timezone: string): string | null {
  if (!isTimezone(timezone)) return null
  const at = new Date(iso)
  const minute = Number(new Intl.DateTimeFormat('en', { timeZone: timezone, minute: 'numeric' }).format(at))
  const local = localTime(at, timezone)
  return `${fmtDay(local.date)}, ${clock(local.hour, minute)}`
}

/** How often the zone's clock under the field is read again: it shows minutes */
const CLOCK_TICK_MS = 30_000

/** The time now, read again every CLOCK_TICK_MS while the component is shown */
function useClock(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_TICK_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}

const zonePart = (timezone: string, language: string, style: 'shortOffset' | 'shortGeneric' | 'longGeneric') =>
  new Intl.DateTimeFormat(language, { timeZone: timezone, timeZoneName: style }).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value ?? ''

const zoneCity = (timezone: string) => timezone.split('/').at(-1)!.replaceAll('_', ' ')

/**
 * The place of a zone in the UI language. Chromium ships no translated city names: where it answers with the English city
 * the start of the long name is taken if that one is translated. An abbreviation or an offset (“ET”, “GMT+4”) → the city.
 */
function zonePlace(timezone: string): string {
  const city = zoneCity(timezone)
  const place = zonePart(timezone, currentLanguage(), 'shortGeneric')
  if (!place || /^(GMT|UTC|[A-Z]{1,5}$)/.test(place)) return city
  if (place !== city) return place
  const long = zonePart(timezone, currentLanguage(), 'longGeneric').split(',')[0]
  return /[^\p{Script=Latin}\P{L}]/u.test(long) && !/GMT|UTC/.test(long) ? long : city
}

/** A zone as people call it: “Moscow Time, UTC+3”, “New York, UTC−5”; an unknown zone is shown as stored */
function zoneLabel(timezone: string, place?: string): string {
  if (timezone === 'UTC' || !isTimezone(timezone)) return timezone
  const offset = zonePart(timezone, 'en-US', 'shortOffset').replace('GMT', 'UTC').replace('-', '\u2212')
  return `${place ?? zonePlace(timezone)}, ${offset}`
}

/** The zone's clock now, “14:05” */
function zoneTime(timezone: string, at: Date): string {
  const minute = Number(new Intl.DateTimeFormat('en', { timeZone: timezone, minute: 'numeric' }).format(at))
  return clock(localTime(at, timezone).hour, minute)
}

/** The options of the zone field by name, with the family's own zone and the device's even where the browser does not list them */
function zoneOptions(own: string): { value: string; label: string }[] {
  const { compare } = new Intl.Collator(currentLanguage())
  const taken = new Set<string>()
  return [...new Set([own, deviceZone(), ...ZONES, 'UTC'])].map(value => {
    const label = zoneLabel(value)
    // several zones share a long name (“Eastern America”): all but the first, the family's own before any, say their city
    const shared = taken.has(label)
    taken.add(label)
    return { value, label: shared ? zoneLabel(value, `${zonePlace(value)} (${zoneCity(value)})`) : label }
  }).sort((a, b) => compare(a.label, b.label))
}

function stateLine(t: Translate, view: RemindersView): string {
  const { settings } = view
  if (!settings.enabled) return t('modules.reminders.off')
  if (!view.linked) return t('modules.reminders.noChat')
  if (!isTimezone(settings.timezone)) return t('modules.reminders.badZone')
  if (view.openMonths.length === 0) return t('modules.reminders.allClosed')
  return view.next ? t('modules.reminders.next', { day: fmtDay(view.next.date), time: clock(view.next.hour, view.next.minute), zone: zoneLabel(settings.timezone) }) : ''
}

/** What the form edits: the schedule. */
type Form = Schedule

const formOf = (view: RemindersView): Form => {
  const { enabled, startDay, hour, timezone } = view.settings
  return { enabled, startDay, hour, timezone }
}
const same = (a: Form, b: Form) =>
  a.enabled === b.enabled && a.startDay === b.startDay && a.hour === b.hour && a.timezone === b.timezone

/** Until anything is set up, the form offers the browser's zone instead of the default UTC */
const untouched = (view: RemindersView) =>
  view.settings.timezone === 'UTC' && !view.settings.enabled && !view.linked && view.settings.lastSentAt === null

/** The reminders schedule on Settings → Notifications. */
export function RemindersBlock() {
  const { t } = useTranslation()
  const reminders = useQuery(remindersQuery)
  const canManage = useCan('manage')
  const [mountedAt] = useState(() => Date.now())
  // the screen's own read decides: an answer cached on an earlier visit is not shown as the current one
  if (!reminders.isFetchedAfterMount) return <Loading className="reminder-state" />
  // a failed re-read keeps settings read on this visit; an answer cached before it is not shown as the current one
  if (!reminders.data || (reminders.isError && reminders.dataUpdatedAt < mountedAt)) return <PageError className="reminder-state">{t('modules.reminders.loadFailed')}</PageError>
  const waiting = !reminders.data.configured && <p className="reminder-state">{t('notifications.waitingBot')}</p>
  // the schedule is a setting of the family: others see what will happen, not the form
  if (!canManage) return waiting || <p className="reminder-state">{stateLine(t, reminders.data)}</p>
  return <>{waiting}<RemindersForm view={reminders.data} /></>
}

/** The schedule, which may be set before the bot is connected; the form starts from the view it was mounted with. */
function RemindersForm({ view }: { view: RemindersView }) {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  /** The browser's zone replaced the default UTC and is not saved yet */
  const [suggested, setSuggested] = useState(() => untouched(view))
  const [form, setForm] = useState<Form>(() =>
    suggested ? { ...formOf(view), timezone: deviceZone() } : formOf(view))
  const [zoneError, setZoneError] = useState(false)
  const zoneErrorId = useId()
  const zoneHintId = useId()
  const zones = useMemo(() => zoneOptions(view.settings.timezone), [view.settings.timezone])
  const clockNow = useClock()
  const send = useMutation({
    mutationFn: (schedule: Form) => apiSend<RemindersView>('/api/reminders', 'PUT', schedule),
    // the answer is the new view
    onSuccess: next => {
      queryClient.setQueryData(remindersQuery.queryKey, next)
      toast.success(t('modules.reminders.saved'))
      setForm(formOf(next))
      setSuggested(false)
    },
    onError: e => toast.error(t('modules.reminders.saveFailed'), e),
  })
  const busy = send.isPending

  function save() {
    if (isTimezone(form.timezone)) return send.mutate(form)
    if (form.enabled) return setZoneError(true)
    // off, the zone is not on the screen: a broken stored one must not stand in the way of switching off
    send.mutate({ ...form, timezone: deviceZone() })
  }

  const { settings } = view
  const changed = !same(form, formOf(view)) && !(suggested && same({ ...form, timezone: 'UTC' }, formOf(view)))
  useUnsavedChanges(changed)
  const last = settings.lastSentAt ? sentAt(settings.lastSentAt, settings.timezone) : null
  return (
    <>
      <div className="reminder-form">
        <div className="family-toggle"><span>{t('notifications.remind')}</span><Switch checked={form.enabled} label={t('notifications.remind')} disabled={busy} onChange={enabled => setForm(f => ({ ...f, enabled }))} /></div>
        {form.enabled && <>
          <div className="form-grid">
            <Field label={t('modules.reminders.startDay')}>
              <Select disabled={busy} value={form.startDay} onChange={e => setForm(f => ({ ...f, startDay: Number(e.target.value) }))}>
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
            <Field label={t('modules.reminders.hour')}>
              <Select disabled={busy} value={form.hour} onChange={e => setForm(f => ({ ...f, hour: Number(e.target.value) }))}>
                {HOURS.map(h => <option key={h} value={h}>{clock(h)}</option>)}
              </Select>
            </Field>
            <div className="reminder-zone">
              <Field label={t('modules.reminders.timezone')}>
                <Select disabled={busy} value={form.timezone} aria-invalid={zoneError || undefined}
                  aria-describedby={[zoneHintId, zoneError ? zoneErrorId : ''].filter(Boolean).join(' ')}
                  onChange={e => { setSuggested(false); setZoneError(false); setForm(f => ({ ...f, timezone: e.target.value })) }}>
                  {zones.map(z => <option key={z.value} value={z.value}>{z.label}</option>)}
                </Select>
              </Field>
              <span id={zoneHintId} className="field__hint">{isTimezone(form.timezone) && t('modules.reminders.zoneNow', { time: zoneTime(form.timezone, clockNow) })}</span>
            </div>
          </div>
          {zoneError && <p id={zoneErrorId} className="close-foot__error" role="alert">{t('modules.reminders.zoneError')}</p>}
          <p className="field__hint">{t('modules.reminders.repeats')}</p>
        </>}
        {changed && <div className="form-actions">
          <button className="btn btn--ghost" disabled={busy} onClick={() => { setForm(formOf(view)); setSuggested(false); setZoneError(false) }}>{t('common.cancel')}</button>
          <button className="btn btn--primary" disabled={busy} onClick={save}>{t('data.common.save')}</button>
        </div>}
        {changed && <Notice tone="neutral">{t('modules.reminders.unsaved')}</Notice>}
      </div>

      {form.enabled && settings.enabled && view.configured && <Notice tone={settings.lastError ? 'warning' : 'neutral'}>
        {settings.lastError
          ? <span className="close-foot__error">{t('modules.reminders.lastError', { error: errorMessage(settings.lastError.code, settings.lastError.params, t('modules.reminders.sendFailed')) })}{' '}</span>
          : last && <>{t('modules.reminders.lastSent', { at: last })}{' '}</>}
        {stateLine(t, view)}
      </Notice>}
    </>
  )
}
