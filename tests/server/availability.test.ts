import { loadTestAuthRuntime } from '../helpers/auth'
import { afterEach, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from '../helpers/db'
import { saveAvailability } from '../../src/server/availability'
import { loadAvailability } from '../../src/server/data'
import { getSnapshot } from '../../src/server/snapshot'
import type { Actor } from '../../src/server/http'
const editor: Actor = { name: 'Editor', source: 'admin', userId: null, rights: { edit: true, manage: true } }
const assessment = { month: '2024-03', name: 'Cash', member: '', currency: 'USD', balance: 100, available: true, reserve: 20, goals: 30, commitments: 10 }
const opened: TestDb[] = []
afterEach(() => opened.splice(0).forEach(db => db.close()))
function setup() { const db = createTestDb(); opened.push(db); db.sqlite.exec("INSERT INTO assets VALUES ('2024-03-31', 'bank', 'Cash', 100, 'USD', ''); INSERT INTO closed_months (month, closed_at, closed_by) VALUES ('2024-03', 'now', 'test')"); return db }
describe('availability persistence', () => {
  it('journals create and update and preserves exactly one assessment', async () => {
    const db = setup()
    await saveAvailability(db, editor, assessment)
    await saveAvailability(db, editor, { ...assessment, reserve: 10 })
    expect(await loadAvailability(db)).toEqual([{ ...assessment, reserve: 10 }])
    expect(db.sqlite.prepare("SELECT op FROM change_log WHERE table_name = 'availability_assessments'").all().map(r => r.op)).toEqual(['insert', 'update'])
  })
  it('an answer changes the money at hand of the next snapshot', async () => {
    const db = setup()
    const at = async () => (await getSnapshot(db, { now: new Date('2024-04-10T09:00:00Z'), download: false })).moneyAtHand
    expect(await at()).toBe(100)
    await saveAvailability(db, editor, assessment)
    expect(await at()).toBe(60)
  })
  it('an answer said while a newer month is reopened takes the place of that month\'s', async () => {
    const db = setup()
    db.sqlite.exec("INSERT INTO availability_assessments (month, name, member, currency, balance, available, reserve, goals, commitments) VALUES ('2024-04', 'Cash', '', 'USD', 100, 1, 0, 0, 0), ('2024-04', 'Other', '', 'USD', 5, 0, 0, 0, 0)")
    const locked = { ...assessment, available: false, reserve: 0, goals: 0, commitments: 0 }
    await saveAvailability(db, editor, locked)
    expect((await loadAvailability(db)).map(a => [a.month, a.name])).toEqual([['2024-04', 'Other'], ['2024-03', 'Cash']])
    expect((await getSnapshot(db, { now: new Date('2024-04-10T09:00:00Z'), download: false })).moneyAtHand).toBe(0)
  })
  it('rejects read-only writes, stale balances, wrong currencies, open months and overallocations atomically', async () => {
    const db = setup()
    await expect(saveAvailability(db, { ...editor, rights: { edit: false, manage: false } }, assessment)).rejects.toMatchObject({ status: 403 })
    for (const change of [{ balance: 101 }, { currency: 'EUR' }, { month: '2024-04' }, { reserve: 101 }, { available: false }, { reserve: -1 }]) await expect(saveAvailability(db, editor, { ...assessment, ...change })).rejects.toBeDefined()
    expect(await loadAvailability(db)).toEqual([])
    expect(db.sqlite.prepare('SELECT * FROM change_log').all()).toEqual([])
  })
})

import { updateAccount, deleteAccount } from '../../src/server/accountOperations'
import { deleteRow, updateRow } from '../../src/server/rows'
import { wipeFamilyData } from '../../src/server/wipe'
import { exportBackup } from '../../src/server/backup'
import { restoreBackup } from '../../src/server/restore'
import { openDatabase } from '../../src/server/db'
import { initializeSchema } from '../../src/server/schema'
import { SCHEMA_FILE, testConfig } from '../helpers/db'
import { withTempDirs } from '../helpers/tmp'
import { join } from 'node:path'
import { createApp } from '../../src/server/app'
import { authFor } from '../helpers/auth'
import { FAMILY_PASSWORD, familyCookie } from '../helpers/session'
const tempDir = withTempDirs('availability-test-')
describe('availability lifecycle', () => {
  it('rolls back confirmation when its journal fails', async () => {
    const db = setup()
    db.sqlite.exec("CREATE TRIGGER fail_availability_log BEFORE INSERT ON change_log WHEN NEW.table_name = 'availability_assessments' BEGIN SELECT RAISE(ABORT, 'injected'); END")
    await expect(saveAvailability(db, editor, assessment)).rejects.toThrow()
    expect(await loadAvailability(db)).toEqual([])
  })
  it('go with a renamed account, stay idle through a currency change, and are deleted with it, journaled', async () => {
    const db = setup()
    db.sqlite.exec("INSERT INTO currencies (code) VALUES ('EUR') ON CONFLICT DO NOTHING")
    const atHand = async () => (await getSnapshot(db, { now: new Date('2024-04-10T09:00:00Z'), download: false })).moneyAtHand
    await saveAvailability(db, editor, assessment)
    const to = { name: 'Renamed', member: 'Other', currency: 'USD', class: 'bank' }
    await updateAccount(db, editor, { from: assessment, values: to })
    const renamed = { ...assessment, name: to.name, member: to.member }
    expect(await loadAvailability(db)).toEqual([renamed])
    await updateAccount(db, editor, { from: to, values: { ...to, currency: 'EUR' } })
    expect(await loadAvailability(db)).toEqual([renamed])
    await updateAccount(db, editor, { from: to, values: to })
    expect(await atHand()).toBe(60)
    await deleteAccount(db, editor, to)
    expect(db.sqlite.prepare('SELECT * FROM assets').all()).toEqual([])
    expect(await loadAvailability(db)).toEqual([])
    expect(db.sqlite.prepare("SELECT op FROM change_log WHERE table_name = 'availability_assessments'").all().map(r => r.op)).toEqual(['insert', 'update', 'delete'])
  })
  it('stay with the account when its deletion fails', async () => {
    const db = setup()
    await saveAvailability(db, editor, assessment)
    db.sqlite.exec("CREATE TRIGGER fail_delete BEFORE DELETE ON availability_assessments BEGIN SELECT RAISE(ABORT, 'injected'); END")
    await expect(deleteAccount(db, editor, assessment)).rejects.toThrow()
    expect(await loadAvailability(db)).toEqual([assessment])
    expect(db.sqlite.prepare('SELECT * FROM assets').all()).toHaveLength(1)
  })
  it('a rename onto the name of an account long gone drops what was said of it', async () => {
    const db = setup()
    await saveAvailability(db, editor, assessment)
    db.sqlite.exec("INSERT INTO availability_assessments (month, name, member, currency, balance, available, reserve, goals, commitments) VALUES ('2024-03', 'Gone', '', 'USD', 5, 0, 0, 0, 0)")
    await updateAccount(db, editor, { from: assessment, values: { name: 'Gone', member: '', currency: 'USD', class: 'bank' } })
    expect(await loadAvailability(db)).toEqual([{ ...assessment, name: 'Gone' }])
  })
  it('do not stand in the way of correcting or deleting one balance, a currency or a member', async () => {
    const db = setup()
    db.sqlite.exec(`INSERT INTO currencies (code) VALUES ('EUR') ON CONFLICT DO NOTHING; INSERT INTO members (name) VALUES ('Robin');
      INSERT INTO availability_assessments (month, name, member, currency, balance, available, reserve, goals, commitments) VALUES ('2024-01', 'Gone', 'Robin', 'EUR', 5, 0, 0, 0, 0);
      INSERT INTO assets VALUES ('2024-04-30', 'bank', 'Cash', 120, 'USD', '')`)
    await saveAvailability(db, editor, assessment)
    const april = Number(db.sqlite.prepare("SELECT rowid FROM assets WHERE date = '2024-04-30'").get()!.rowid)
    await updateRow(db, 'assets', april, { currency: 'EUR' }, editor)
    await deleteRow(db, 'assets', april, editor)
    expect(await loadAvailability(db)).toHaveLength(2)
    await deleteRow(db, 'currencies', Number(db.sqlite.prepare("SELECT rowid FROM currencies WHERE code = 'EUR'").get()!.rowid), editor)
    await deleteRow(db, 'members', Number(db.sqlite.prepare("SELECT rowid FROM members WHERE name = 'Robin'").get()!.rowid), editor)
    expect(await loadAvailability(db)).toEqual([assessment])
  })
  it('API reads confirmations and writes through signed-in editor routes', async () => {
    const db = setup()
    const config = testConfig({ password: FAMILY_PASSWORD })
    const auth = authFor(config)
    const app = createApp({ db, config, auth, ratesOnline: false })
    expect((await app.request('/api/availability')).status).toBe(401)
    const headers = { Cookie: await familyCookie(auth), 'Content-Type': 'application/json' }
    const saved = await app.request('/api/availability', { method: 'PUT', headers, body: JSON.stringify(assessment) })
    expect(saved.status).toBe(200)
    expect(await (await app.request('/api/availability', { headers })).json()).toEqual({ assessments: [assessment] })
    expect((await app.request('/api/availability', { method: 'DELETE', headers, body: JSON.stringify(assessment) })).status).toBe(405)
  })
  it('wipe removes all monthly confirmations', async () => {
    const db = setup()
    await saveAvailability(db, editor, assessment)
    await wipeFamilyData(db, editor, new Date())
    expect(await loadAvailability(db)).toEqual([])
  })
  it('backup and restore preserve confirmations and signatures', async () => {
    const dir = tempDir()
    const source = openDatabase(join(dir, 'source.sqlite')); opened.push(source)
    initializeSchema(source, SCHEMA_FILE)
    source.sqlite.exec("INSERT INTO assets VALUES ('2024-03-31', 'bank', 'Cash', 100, 'USD', ''); INSERT INTO closed_months (month, closed_at, closed_by) VALUES ('2024-03', 'now', 'test')")
    await saveAvailability(source, editor, assessment)
    const backup = new Uint8Array(await (await exportBackup(source)).arrayBuffer())
    const target = openDatabase(join(dir, 'target.sqlite')); opened.push(target)
    initializeSchema(target, SCHEMA_FILE)
    await restoreBackup(target, backup, { schemaFile: SCHEMA_FILE, dataDir: dir, actor: editor, now: new Date() })
    expect(await loadAvailability(target)).toEqual([assessment])
  })
})

import { userCookie } from '../helpers/session'
import { planSharedPassword } from '../../src/server/authSettings'
import { loadDemoData } from '../../src/server/demoData'
describe('availability authorization and reset', () => {
  it('viewers can read but cannot PUT or DELETE even with a manager-like request body', async () => {
    const db = setup()
    db.sqlite.exec("INSERT INTO members (name) VALUES ('Viewer'); INSERT INTO users (member, telegram_id, can_edit, can_vote, can_manage, created_at, updated_at) VALUES ('Viewer', '101', 0, 0, 0, '2020-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z')")
    const config = testConfig({ mode: 'telegram', TELEGRAM_BOT_TOKEN: '1:x' })
    const auth = authFor(config)
    const app = createApp({ db, config, auth, ratesOnline: false })
    const headers = { Cookie: await userCookie(auth, 1), 'Content-Type': 'application/json' }
    expect((await app.request('/api/availability', { headers })).status).toBe(200)
    for (const method of ['PUT', 'DELETE']) expect((await app.request('/api/availability', { method, headers, body: JSON.stringify({ ...assessment, rights: { edit: true } }) })).status).toBe(403)
    expect(await loadAvailability(db)).toEqual([])
  })
  it('demo replacement clears real-family confirmations instead of applying them to demo names', async () => {
    const db = setup()
    await saveAvailability(db, editor, assessment)
    const config = testConfig({ password: FAMILY_PASSWORD })
    const auth = await loadTestAuthRuntime(db, config, { log() {} })
    const plan = await planSharedPassword(auth, editor, {})
    loadDemoData(db, { actor: editor, language: 'en-US', now: new Date('2024-04-01T00:00:00Z'), plan })
    expect(await loadAvailability(db)).toEqual([])
  })
})
