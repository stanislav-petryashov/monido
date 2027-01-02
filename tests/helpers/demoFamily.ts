import type { SpendingRecords } from '../../src/domain/api'
import type { FinanceRows, FinanceSnapshot } from '../../src/domain/types'
import { buildFamily, type DemoFamilyKey } from '../../src/demo/family'
import { buildSnapshot } from '../../src/domain/snapshot'
import { getSpending } from '../../src/modules/cashflow/spending'
import { loadAll } from '../../src/server/data'
import { writeFamily } from '../../src/server/demo/writeFamily'
import { createTestDb } from './db'

/** The day the cash-flow mock-up's figures were read from the dev database: September 2026 is the last closed month */
export const DEMO_TODAY = new Date('2026-11-12T12:00:00Z')

type DemoData = { snapshot: FinanceSnapshot; spending: SpendingRecords; rows: FinanceRows; build: (rows: FinanceRows) => FinanceSnapshot }
const cached = new Map<string, Promise<DemoData>>()

/**
 * A demo family's snapshot and /api/spending as the server builds them on a day (rates from the family's own table); by
 * default the en-US one on 12.11.2026: the figures of docs/superpowers/specs/2026-11-12-cashflow-mockup/data.js. Built once
 * per test file. `rows` and `build` rebuild the snapshot from changed rows (a currency without a rate) with the same rates and day.
 */
export function demoFamilyData(key: DemoFamilyKey = 'en-US', baseCurrency = 'USD', today = DEMO_TODAY): Promise<DemoData> {
  const id = `${key} ${baseCurrency} ${today.toISOString()}`
  const made = cached.get(id) ?? (async () => {
    const family = buildFamily({ today: today.toISOString().slice(0, 10), family: key })
    const db = createTestDb()
    writeFamily(db.sqlite, family)
    const byDate = new Map<string, Record<string, number>>()
    for (const r of family.fxRates) byDate.set(r.date, { ...byDate.get(r.date), [r.currency]: r.per_usd })
    const build = (rows: FinanceRows) => buildSnapshot({ rows, rateAt: date => byDate.get(date) ?? {}, baseCurrency, familyCurrency: baseCurrency, today })
    const rows = await loadAll(db)
    const snapshot = build(rows)
    const spending = await getSpending(db, today)
    db.close()
    return { snapshot, spending, rows, build }
  })()
  cached.set(id, made)
  return made
}
