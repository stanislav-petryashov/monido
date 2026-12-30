// "Change history" → Revert never leaves a record split or a link dangling: a compound rename is put back on its own
// screen, and a revert runs the modules' checks as a rows-API write would.
import { afterEach, describe, expect, it } from 'vitest'
import { insertRow, revertChange, updateRow } from '../../src/server/rows'
import { deleteLoan, updateLoan } from '../../src/modules/loans/operations'
import { saveAccountLines } from '../../src/modules/cashflow/spending'
import { renameMember } from '../../src/server/memberRename'
import { updateAccount } from '../../src/server/accountOperations'
import { createTestDb, type TestDb } from '../helpers/db'
import type { Actor } from '../../src/server/http'

const actor: Actor = { name: 'a', source: 'admin', userId: null, rights: { edit: true, manage: true } }
const loan = { name: 'Car', issue_date: '2024-01-01', principal: 12000, rate: 5, term_months: 36, monthly_payment: 360, currency: 'USD', member: 'Robin' }

const opened: TestDb[] = []
afterEach(() => { opened.splice(0).forEach(db => db.close()) })
function setup() {
  const db = createTestDb()
  opened.push(db)
  db.sqlite.exec("INSERT OR IGNORE INTO members (name) VALUES ('Robin')")
  const all = (sql: string) => db.sqlite.prepare(sql).all()
  const lastId = (where: string) => (db.sqlite.prepare(`SELECT id FROM change_log WHERE ${where} ORDER BY id DESC LIMIT 1`).get() as { id: number }).id
  const refusal = async (id: number) => revertChange(db, id, actor).then(() => 'reverted', (e: { code?: string }) => e.code)
  return { db, all, lastId, refusal }
}

describe('revert keeps records whole', () => {
  it('one line of a loan rename is refused: the loan, its early payments and payments keep one name', async () => {
    const { db, all, lastId, refusal } = setup()
    await insertRow(db, 'loans', loan, actor)
    await insertRow(db, 'loan_early_payments', { loan_name: 'Car', payment_date: '2024-06-10', amount: 500, strategy: 'reduce_term' }, actor)
    db.sqlite.exec("INSERT INTO loan_payments (date, loan_name, amount, currency) VALUES ('2024-02-01', 'Car', 360, 'USD')")
    await updateLoan(db, actor, 1, { expectedName: 'Car', name: 'Auto' })
    expect(await refusal(lastId("table_name = 'loans' AND op = 'update'"))).toBe('loan_by_route')
    expect(await refusal(lastId("table_name = 'loan_early_payments' AND op = 'update'"))).toBe('invalid_value')
    expect(all('SELECT name FROM loans')).toEqual([{ name: 'Auto' }])
    expect(all('SELECT loan_name FROM loan_early_payments')).toEqual([{ loan_name: 'Auto' }])
    expect(all('SELECT loan_name FROM loan_payments')).toEqual([{ loan_name: 'Auto' }])
  })

  it('one balance of an account rename is refused while the account has other rows; the last one goes back', async () => {
    const { db, all, lastId, refusal } = setup()
    for (const date of ['2025-01-31', '2025-02-28']) await insertRow(db, 'assets', { date, name: 'Bank', member: 'Robin', value: 100, currency: 'USD', class: 'bank' }, actor)
    await insertRow(db, 'monthly_cashflow', { date: '2025-01-01', bank: 'Bank', member: 'Robin', active_income: 10, passive_income: 0, expense: 5, currency: 'USD' }, actor)
    await updateAccount(db, actor, { from: { name: 'Bank', member: 'Robin' }, values: { name: 'Bank2', member: 'Robin', currency: 'USD', class: 'bank' } })
    expect(await refusal(lastId("table_name = 'assets' AND op = 'update'"))).toBe('account_by_route')
    expect(all('SELECT DISTINCT name FROM assets')).toEqual([{ name: 'Bank2' }])
    expect(all('SELECT bank FROM monthly_cashflow')).toEqual([{ bank: 'Bank2' }])
  })

  it('a balance renamed alone on Records goes back alone', async () => {
    const { db, all, lastId, refusal } = setup()
    await insertRow(db, 'assets', { date: '2025-01-31', name: 'Bank', member: 'Robin', value: 100, currency: 'USD', class: 'bank' }, actor)
    await updateRow(db, 'assets', 1, { name: 'Typo' }, actor)
    expect(await refusal(lastId("table_name = 'assets' AND op = 'update'"))).toBe('reverted')
    expect(all('SELECT name FROM assets')).toEqual([{ name: 'Bank' }])
  })
})

describe('revert runs the modules\' checks', () => {
  it('undoing a loan insert is refused like its delete: its early payments would be left behind', async () => {
    const { db, all, lastId, refusal } = setup()
    await insertRow(db, 'loans', loan, actor)
    await insertRow(db, 'loan_early_payments', { loan_name: 'Car', payment_date: '2024-06-10', amount: 500, strategy: 'reduce_term' }, actor)
    expect(await refusal(lastId("table_name = 'loans' AND op = 'insert'"))).toBe('loan_by_route')
    expect(all('SELECT name FROM loans')).toEqual([{ name: 'Car' }])
  })

  it('undoing the insert of a property\'s only valuation is refused like its delete: a loan it secures would dangle', async () => {
    const { db, all, lastId, refusal } = setup()
    await insertRow(db, 'real_estate', { name: 'House', purchase_date: '2022-09-15', purchase_price: 520000, purchase_currency: 'USD', valuation_year: 2022, value: 520000, currency: 'USD', member: 'Robin' }, actor)
    await insertRow(db, 'loans', { ...loan, secured_by: 'House' }, actor)
    expect(await refusal(lastId("table_name = 'real_estate' AND op = 'insert'"))).toBe('last_valuation')
    expect(all('SELECT name, secured_by FROM loans')).toEqual([{ name: 'Car', secured_by: 'House' }])
  })

  it('undoing a cash-flow edit is refused when the old total is below the lines filed since', async () => {
    const { db, all, lastId, refusal } = setup()
    await insertRow(db, 'monthly_cashflow', { date: '2025-01-01', bank: 'Bank', member: 'Robin', active_income: 10, passive_income: 0, expense: 100, currency: 'USD' }, actor)
    await updateRow(db, 'monthly_cashflow', 1, { expense: 500 }, actor)
    db.sqlite.exec("INSERT INTO spending_categories (name, kind) VALUES ('Food', 'mandatory'); INSERT INTO flow_lines (date, bank, member, category_id, amount) SELECT '2025-01-01', 'Bank', 'Robin', id, 400 FROM spending_categories WHERE name = 'Food'")
    expect(await refusal(lastId("table_name = 'monthly_cashflow' AND op = 'update'"))).toBe('lines_exceed_total')
    expect(all('SELECT expense FROM monthly_cashflow')).toEqual([{ expense: 500 }])
  })
})

describe('revert of a deletion', () => {
  it('a category line does not go back over the account\'s total; it does once there is room', async () => {
    const { db, all, lastId, refusal } = setup()
    db.sqlite.exec("INSERT INTO spending_categories (id, name, kind) VALUES (101, 'Food', 'mandatory'), (102, 'Fun', 'optional'); INSERT INTO closed_months (month, closed_at, closed_by) VALUES ('2026-01', 't', 'x')")
    await insertRow(db, 'monthly_cashflow', { date: '2026-01-01', bank: 'Bank', member: 'Robin', active_income: 0, passive_income: 0, expense: 100, currency: 'USD' }, actor)
    const save = (items: { categoryId: number; amount: number }[]) => saveAccountLines(db, actor, '2026-01', { bank: 'Bank', member: 'Robin' }, { items }, new Date('2026-02-10T00:00:00Z'))
    await save([{ categoryId: 101, amount: 100 }])
    await save([{ categoryId: 102, amount: 100 }])
    const id = lastId("table_name = 'flow_lines' AND op = 'delete'")
    expect(await refusal(id)).toBe('lines_exceed_total')
    expect(all('SELECT category_id FROM flow_lines')).toEqual([{ category_id: 102 }])
    await save([])
    expect(await refusal(id)).toBe('reverted')
    expect(all('SELECT category_id FROM flow_lines')).toEqual([{ category_id: 101 }])
  })

  it('a loan of a member renamed since is refused; of the family itself it goes back', async () => {
    const { db, all, lastId, refusal } = setup()
    for (const [name, member] of [['Car', 'Robin'], ['Boat', 'Shared']]) {
      await insertRow(db, 'loans', { ...loan, name, member }, actor)
      const { rowid } = db.sqlite.prepare('SELECT rowid FROM loans WHERE name = ?').get(name) as { rowid: number }
      await deleteLoan(db, actor, rowid)
    }
    const { rowid } = db.sqlite.prepare("SELECT rowid FROM members WHERE name = 'Robin'").get() as { rowid: number }
    await renameMember(db, rowid, { name: 'Rob' }, actor)
    const deleted = (name: string) => lastId(`table_name = 'loans' AND op = 'delete' AND before_json LIKE '%${name}%'`)
    expect(await refusal(deleted('Car'))).toBe('unknown_member')
    expect(await refusal(deleted('Boat'))).toBe('reverted')
    expect(all('SELECT name, member FROM loans')).toEqual([{ name: 'Boat', member: 'Shared' }])
  })
})

describe('revert after later changes', () => {
  const property = { purchase_date: '2022-09-15', purchase_price: 520000, purchase_currency: 'USD', valuation_year: 2024, value: 520000, currency: 'USD', member: 'Robin' }

  it('a property rename is not undone onto a name another property took since', async () => {
    const { db, all, lastId, refusal } = setup()
    const { updateProperty } = await import('../../src/modules/real-estate/operations')
    await insertRow(db, 'real_estate', { ...property, name: 'Cedar' }, actor)
    await updateProperty(db, actor, { name: 'Cedar', values: { name: 'Birch', purchase_date: property.purchase_date, purchase_price: property.purchase_price, purchase_currency: 'USD', member: 'Robin' } })
    await insertRow(db, 'real_estate', { ...property, name: 'Cedar', valuation_year: 2025, purchase_price: 100 }, actor)
    expect(await refusal(lastId("table_name = 'real_estate' AND op = 'update'"))).toBe('property_exists')
    expect(all('SELECT name FROM real_estate ORDER BY rowid')).toEqual([{ name: 'Birch' }, { name: 'Cedar' }])
  })

  it('a property rename is not undone while a loan linked to the new name since would be left pointing at nothing', async () => {
    const { db, all, lastId, refusal } = setup()
    const { updateProperty } = await import('../../src/modules/real-estate/operations')
    await insertRow(db, 'real_estate', { ...property, name: 'Cedar' }, actor)
    await updateProperty(db, actor, { name: 'Cedar', values: { name: 'Birch', purchase_date: property.purchase_date, purchase_price: property.purchase_price, purchase_currency: 'USD', member: 'Robin' } })
    await insertRow(db, 'loans', { ...loan, secured_by: 'Birch' }, actor)
    expect(await refusal(lastId("table_name = 'real_estate' AND op = 'update'"))).toBe('property_by_route')
    expect(all('SELECT secured_by FROM loans')).toEqual([{ secured_by: 'Birch' }])
  })

  it('a one-balance account rename is not undone while its closings stay under the new name', async () => {
    const { db, all, lastId, refusal } = setup()
    await insertRow(db, 'assets', { date: '2025-01-31', name: 'Bank', member: 'Robin', value: 100, currency: 'USD', class: 'bank' }, actor)
    db.sqlite.exec("INSERT INTO account_closings VALUES ('Bank', 'Robin', '2025-01')")
    await updateAccount(db, actor, { from: { name: 'Bank', member: 'Robin' }, values: { name: 'Bank2', member: 'Robin', currency: 'USD', class: 'bank' } })
    expect(await refusal(lastId("table_name = 'assets' AND op = 'update'"))).toBe('account_by_route')
    expect(all('SELECT name FROM account_closings')).toEqual([{ name: 'Bank2' }])
  })
})
