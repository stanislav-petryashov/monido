import { describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildFamily, familyCurrency } from '../../src/demo/family'
import { flowMonths, periodFlows, periodMonths } from '../../src/domain/cashflowPeriod'
import { incomeFlow, type FlowPart } from '../../src/domain/incomeFlow'
import { ASSET_PERIODS } from '../../src/domain/types'
import { LANGUAGES } from '../../src/i18n/languages'
import { writeFamily } from '../../src/server/demo/writeFamily'
import { openDatabase } from '../../src/server/db'
import { initializeSchema } from '../../src/server/schema'
import { getSnapshot } from '../../src/server/snapshot'
import { SCHEMA_FILE } from '../helpers/db'

const TODAY = '2026-10-21'
const noFetch = (() => { throw new Error('no rate request expected') }) as unknown as typeof fetch
const cents = (parts: FlowPart[]) => Math.round(parts.reduce((a, n) => a + n.amount, 0) * 100)

async function snapshotOf(key: (typeof LANGUAGES)[number]) {
  const dir = mkdtempSync(join(tmpdir(), 'income-flow-'))
  const db = openDatabase(join(dir, 'finance.sqlite'))
  try {
    initializeSchema(db, SCHEMA_FILE)
    const family = buildFamily({ today: TODAY, family: key })
    writeFamily(db.sqlite, family)
    return await getSnapshot(db, { now: new Date(`${TODAY}T12:00:00Z`), fetchImpl: noFetch, currency: familyCurrency(family) })
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

describe.each(LANGUAGES)('where the income went, the %s family', key => {
  it('every period kind balances to the cent for the family and each of its people, every part above zero', async () => {
    const snapshot = await snapshotOf(key)
    const all = flowMonths(snapshot.cashflow.rows)
    for (const kind of ASSET_PERIODS) {
      const months = periodMonths(all, all.at(-1)!, kind)
      for (const member of [null, ...snapshot.members]) {
        const rows = snapshot.cashflow.rows.filter(r => member === null || r.member === member)
        const flow = incomeFlow(periodFlows(rows, months), months, snapshot.flowExtras, member)
        if ('problem' in flow) throw new Error(`${kind} ${member}: ${flow.problem}`)
        expect(cents([...flow.kept, ...flow.spent]), `${kind} ${member}`).toBe(Math.round(flow.total * 100))
        expect(cents(flow.kept), `${kind} ${member}`).toBe(Math.round((flow.saved + flow.taken) * 100))
        for (const p of [...flow.kept, ...flow.spent]) expect(p.amount, p.key).toBeGreaterThan(0)
      }
    }
  }, 30_000)
})
