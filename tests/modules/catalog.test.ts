import { MODULES, moduleMeta, tableOwner } from '../../src/modules/catalog'
import { MODULE_KEYS } from '../../src/modules/types'
import { DATA_TABLES } from '../../src/domain/journal'

/** The tables of the removed family voting: kept, so that a wipe still empties them */
const VOTING = ['proposal_votes', 'proposal_messages', 'proposal_versions', 'proposals', 'advisor_settings']

describe('module catalog', () => {
  it('lists every key once, in the order of MODULE_KEYS', () => {
    expect(MODULES.map(m => m.key)).toEqual([...MODULE_KEYS])
  })

  it('owns only data tables (plus the reminder settings and the tables of the removed voting), each table by at most one module', () => {
    const owned = MODULES.flatMap(m => m.tables)
    expect(new Set(owned).size).toBe(owned.length)
    for (const t of owned) expect([...DATA_TABLES, 'reminder_settings', ...VOTING]).toContain(t)
  })

  it('the advisor and reminders are absent in the demo; every other module is everywhere', () => {
    expect(MODULES.filter(m => m.notInDemo).map(m => m.key)).toEqual(['advisor', 'reminders'])
    expect(moduleMeta('loans').notInDemo).toBeUndefined()
  })

  it('knows who owns a table', () => {
    expect(tableOwner('loan_early_payments')?.key).toBe('loans')
    expect(tableOwner('assets')).toBeNull()
    expect(tableOwner('modules')).toBeNull()
  })
})
