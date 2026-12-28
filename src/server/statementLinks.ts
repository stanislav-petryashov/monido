// What reading bank statements needs from the database: the loans' scheduled payments, the balances to compare with, and the
// person's earlier answers (which category a bank's category or a payee belongs to), kept as one JSON setting.
import type { Database, PreparedStatement } from './db'
import { loadAssets, loadClosedMonths, loadEarlyPayments, loadLoans } from './data'
import { projectCurrencies, readFamilyCurrency, readSetting } from './familyCurrency'
import { ensureRates } from './fx'
import { InputError } from './http'
import { isoDate, monthOf, shiftMonth } from '../domain/dates'
import { convert } from '../domain/fx'
import { loanPaymentsFor, prevFinishedMonth } from '../domain/monthClose'
import type { StatementContext, StatementLinks } from '../domain/api'

const KEY = 'statement_links'
/** How far back the schedules are given: banks export a few years at most */
const LOAN_MONTHS = 60
const MAX_LINKS = 5000
const MAX_TEXT = 500

/** Entries of the right shape; null: the value is not a set of links */
function parseLinks(value: unknown): StatementLinks | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value)
  if (entries.length > MAX_LINKS) return null
  if (!entries.every(([k, v]) => k.length <= MAX_TEXT && ((typeof v === 'string' && v.length <= MAX_TEXT) || Number.isSafeInteger(v)))) return null
  return Object.fromEntries<StatementLinks[string]>(entries)
}

async function readLinks(db: Database): Promise<StatementLinks> {
  const stored = await readSetting(db, KEY)
  try { return parseLinks(JSON.parse(stored ?? '{}')) ?? {} } catch { return {} }
}

/** The write that adds the answers to those kept (a new answer replaces the old one); none when nothing was answered. */
export async function linksStatement(db: Database, value: unknown): Promise<PreparedStatement[]> {
  if (value === undefined) return []
  const links = parseLinks(value)
  if (!links) throw new InputError('invalid_value', 400, { column: 'links' })
  if (Object.keys(links).length === 0) return []
  // the new answers go last, so the limit drops the oldest ones
  const older = Object.entries(await readLinks(db)).filter(([key]) => !(key in links))
  const kept = [...older, ...Object.entries(links)].slice(-MAX_LINKS)
  // not journaled: the journal shows changes of the family's figures, and an answer changes none by itself
  return [db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(KEY, JSON.stringify(Object.fromEntries(kept)))]
}

export async function getStatementContext(db: Database, now: Date): Promise<StatementContext> {
  const [closed, assets, loans, earlyPayments, links] = await Promise.all([loadClosedMonths(db), loadAssets(db), loadLoans(db), loadEarlyPayments(db), readLinks(db)])
  const until = prevFinishedMonth(now)
  const first = closed.map(c => c.month).sort()[0]
  const months = Array.from({ length: LOAN_MONTHS }, (_, i) => shiftMonth(until, -i))
  const [currencies, familyCurrency] = await Promise.all([projectCurrencies(db), readFamilyCurrency(db)])
  const today = isoDate(now)
  // null: nothing is downloaded; a currency without a stored rate is ranked as it is
  const perUsd = (await ensureRates(db, [today], currencies, today, null)).lookup(today)
  return {
    rates: Object.fromEntries(currencies.map(c => [c, convert(1, c, familyCurrency, perUsd) ?? 1])),
    links,
    loans: months.flatMap(month => loanPaymentsFor(month, loans, earlyPayments, null).map(l => ({ month, name: l.name, currency: l.currency, amount: l.scheduled }))),
    balances: assets.filter(a => monthOf(a.date) === first).map(a => ({ name: a.name, member: a.member ?? '', month: monthOf(a.date), value: a.value })),
  }
}
