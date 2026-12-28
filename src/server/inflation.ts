// The official yearly inflation of the family currency's country, for a family that entered no figure of its own: World Bank
// open data (no key), kept in app_settings so that it is asked for once a month and survives a restart and an outage.
import type { Database } from './db'
import { readSetting } from './familyCurrency'
import { errorType, logEvent } from './log'
import { isoDate } from '../domain/dates'

export interface OfficialInflation { ratePct: number; year: number }
/** `figure` null: the source has none for this currency, asked again as any other after REFRESH_DAYS */
interface Stored { currency: string; checked: string; figure: OfficialInflation | null }

const KEY = 'official_inflation'
const REFRESH_DAYS = 30
const FETCH_TIMEOUT_MS = 3000
/** After a failed download nothing is asked for this long: every snapshot would otherwise wait out the timeout again. */
const FAILURE_BACKOFF_MS = 60 * 60_000
/** A country that stopped publishing: a figure older than this says nothing about prices now. */
const MAX_AGE_YEARS = 3
const tooOld = (year: number, now: Date) => year < now.getUTCFullYear() - MAX_AGE_YEARS

let failedAt = -Infinity
/** @public Test seam: forgets the last failure. */
export const forgetInflationFailure = () => { failedAt = -Infinity }

/** An ISO 4217 code starts with its country's ISO 3166 code; the euro is the source's "Euro area". */
const countryOf = (currency: string) => currency === 'EUR' ? 'XC' : currency.slice(0, 2)

const urlOf = (currency: string) =>
  `https://api.worldbank.org/v2/country/${encodeURIComponent(countryOf(currency))}/indicator/FP.CPI.TOTL.ZG?format=json&mrnev=1`

/** `[page, rows]`; a country the source does not know or has no figure for comes without rows. */
function parseFigure(body: unknown, now: Date): OfficialInflation | null {
  if (!Array.isArray(body)) throw new Error('unexpected answer')
  const row = (Array.isArray(body[1]) ? body[1][0] : null) as { date?: unknown; value?: unknown } | null | undefined
  const year = Number(row?.date)
  if (typeof row?.value !== 'number' || !Number.isFinite(row.value) || !Number.isInteger(year) || tooOld(year, now)) return null
  return { ratePct: Math.round(row.value * 10) / 10, year }
}

/** The figure for `currency`; null when there is none. `fetchImpl` null is offline: only what is stored. */
export async function officialInflation(db: Database, currency: string, now: Date, fetchImpl: typeof fetch | null = fetch): Promise<OfficialInflation | null> {
  const text = await readSetting(db, KEY)
  const row = text === undefined ? null : JSON.parse(text) as Stored
  const stored = row?.currency === currency ? row : null
  const today = isoDate(now)
  const kept = stored?.figure && !tooOld(stored.figure.year, now) ? stored.figure : null
  const fresh = stored !== null && now.getTime() - Date.parse(stored.checked) < REFRESH_DAYS * 86_400_000
  if (fresh || !fetchImpl || Date.now() - failedAt < FAILURE_BACKOFF_MS) return kept
  try {
    const res = await fetchImpl(urlOf(currency), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const figure = parseFigure(await res.json(), now)
    await db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value')
      .bind(KEY, JSON.stringify({ currency, checked: today, figure } satisfies Stored)).run()
    return figure
  } catch (error) {
    failedAt = Date.now()
    logEvent('ERROR', 'monido.inflation.download_failed', 'Inflation download failed', { 'error.type': errorType(error) })
    return kept
  }
}
