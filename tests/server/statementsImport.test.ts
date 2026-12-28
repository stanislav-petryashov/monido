import { beforeEach, describe, expect, it } from 'vitest'
import { importHistory, removeImportedHistory } from '../../src/server/historyImport'
import { getSnapshot } from '../../src/server/snapshot'
import { getStatementContext } from '../../src/server/statementLinks'
import type { Actor } from '../../src/server/http'
import { createTestDb, type TestDb } from '../helpers/db'

const actor: Actor = { name: 'owner@example.com', source: 'admin', rights: { edit: true, manage: true }, userId: null }
const NOW = new Date('2031-08-10T09:00:00Z')
const all = (db: TestDb, sql: string) => db.sqlite.prepare(sql).all().map(r => ({ ...(r as Record<string, unknown>) }))
const flow = (month: string, active: number, expense: number, groceries: number) =>
  ({ account: 0, month, active, passive: 0, expense, items: groceries ? [{ categoryId: 901, amount: groceries }] : [] })
const body = {
  accounts: [{ name: 'Quillmark Bank', member: 'Robin', class: 'bank', currency: 'RUB' }],
  months: [{ month: '2031-03', values: [80] }, { month: '2031-04', values: [90] }],
  flows: [flow('2031-03', 50, 30, 20), flow('2031-04', 40, 10, 0)],
  loans: [{ month: '2031-04', name: 'Car', amount: 20 }],
  links: { 'RUB|out|c|food': 901, 'RUB|out|p|robin q.': 'own' },
}

let db: TestDb
beforeEach(() => {
  db = createTestDb()
  db.sqlite.exec(`
    INSERT INTO assets (date, class, name, value, currency, member) VALUES ('2031-05-31', 'bank', 'Quillmark Bank', 100, 'RUB', 'Robin');
    INSERT INTO monthly_cashflow (date, bank, active_income, passive_income, expense, currency, member) VALUES ('2031-05-01', 'Quillmark Bank', 1, 0, 1, 'RUB', 'Robin');
    INSERT INTO closed_months VALUES ('2031-05', 't', 'wizard');
    INSERT OR IGNORE INTO members (name) VALUES ('Robin');
    INSERT OR IGNORE INTO currencies (code) VALUES ('RUB');
    INSERT INTO spending_categories (id, name) VALUES (901, 'Food at home');
    INSERT INTO loans (name, issue_date, principal, rate, term_months, monthly_payment, currency, member, payment_day)
      VALUES ('Car', '2031-01-10', 240, 0, 12, 20, 'RUB', 'Robin', 10);
  `)
})
const counts = () => Object.fromEntries(['assets', 'monthly_cashflow', 'flow_lines', 'loan_payments', 'closed_months'].map(t => [t, all(db, `SELECT count(*) AS n FROM ${t}`)[0].n]))

describe('past months from statements', () => {
  it('writes balances, flows, lines and loan payments, and the dashboard reads the months as whole', async () => {
    await importHistory(db, body, actor, NOW)
    expect(counts()).toEqual({ assets: 3, monthly_cashflow: 3, flow_lines: 1, loan_payments: 1, closed_months: 3 })
    expect(all(db, 'SELECT date, bank, member, category_id, amount FROM flow_lines')).toEqual([{ date: '2031-03-01', bank: 'Quillmark Bank', member: 'Robin', category_id: 901, amount: 20 }])
    const s = await getSnapshot(db, { now: NOW, currency: 'RUB', download: false })
    // a loan payment is a row of its own
    expect([...new Set(s.cashflow.rows.map(r => r.month))]).toEqual(['2031-03', '2031-04', '2031-05'])
    expect(s.warnings.filter(w => ['missing_cashflow', 'lines_exceed_total', 'orphan_lines'].includes(w.code))).toEqual([])
  })

  it('takes the place of what those months already held, and removing the history leaves the family’s own months', async () => {
    db.sqlite.exec(`
      INSERT INTO monthly_cashflow (date, bank, active_income, passive_income, expense, currency, member) VALUES ('2031-04-01', 'Quillmark Bank', 7, 0, 7, 'RUB', 'Robin');
      INSERT INTO flow_lines (date, bank, member, category_id, amount) VALUES ('2031-04-01', 'Quillmark Bank', 'Robin', 901, 7);
    `)
    await importHistory(db, body, actor, NOW)
    expect(counts()).toMatchObject({ monthly_cashflow: 3, flow_lines: 1 })
    await removeImportedHistory(db, actor, NOW)
    expect(counts()).toEqual({ assets: 1, monthly_cashflow: 1, flow_lines: 0, loan_payments: 0, closed_months: 1 })
  })

  it('a refused import writes neither rows nor answers', async () => {
    await expect(importHistory(db, { ...body, flows: body.flows.slice(1) }, actor, NOW)).rejects.toMatchObject({ code: 'history_has_problems' })
    await expect(importHistory(db, { ...body, links: { a: { b: 1 } } }, actor, NOW)).rejects.toMatchObject({ code: 'invalid_value' })
    await expect(importHistory(db, { ...body, loans: {} }, actor, NOW)).rejects.toMatchObject({ code: 'invalid_json' })
    expect(counts()).toMatchObject({ assets: 1, monthly_cashflow: 1 })
    expect((await getStatementContext(db, NOW)).links).toEqual({})
  })

  it('past the limit the oldest answers go, never the new ones', async () => {
    const stored = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`k${i}`, 1]))
    db.sqlite.prepare("INSERT INTO app_settings (key, value) VALUES ('statement_links', ?)").run(JSON.stringify(stored))
    await importHistory(db, { ...body, links: { k0: 2, fresh: 3 } }, actor, NOW)
    const { links } = await getStatementContext(db, NOW)
    expect(Object.keys(links)).toHaveLength(5000)
    expect(links).toMatchObject({ k0: 2, fresh: 3 })
    expect(links).not.toHaveProperty('k1')
  })

  it('gives the next statements the answers, the loans’ schedules and the balances to count from', async () => {
    db.sqlite.exec('DELETE FROM loan_payments')
    await importHistory(db, body, actor, NOW)
    const context = await getStatementContext(db, NOW)
    expect(context.links).toEqual(body.links)
    expect(context.loans).toContainEqual({ month: '2031-04', name: 'Car', currency: 'RUB', amount: 20 })
    // nothing is due before the loan was taken
    expect(context.loans.some(l => l.month === '2030-12' && l.amount > 0)).toBe(false)
    expect(context.balances).toEqual([{ name: 'Quillmark Bank', member: 'Robin', month: '2031-03', value: 80 }])
    expect(context.rates.RUB).toBe(1)
  })
})
