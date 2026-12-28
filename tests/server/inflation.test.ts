import { describe, expect, it, vi } from 'vitest'
import { officialInflation } from '../../src/server/inflation'
import { getSnapshot } from '../../src/server/snapshot'
import { createTestDb } from '../helpers/db'
import { jsonResponse } from '../helpers/http'

const NOW = new Date('2026-12-28T10:00:00Z')
const later = (days: number) => new Date(NOW.getTime() + days * 86_400_000)
const source = (value: number | null, date = '2025') =>
  vi.fn<typeof fetch>(async () => jsonResponse([{ page: 1 }, value === null ? null : [{ date, value }]]))

describe('officialInflation', () => {
  it('asks for the country of the currency once a month and serves the stored figure in between', async () => {
    const db = createTestDb()
    const fetchImpl = source(8.71986939402666)
    expect(await officialInflation(db, 'RUB', NOW, fetchImpl)).toEqual({ ratePct: 8.7, year: 2025 })
    expect(String(fetchImpl.mock.calls[0][0])).toContain('/country/RU/')
    expect(await officialInflation(db, 'RUB', later(29), fetchImpl)).toEqual({ ratePct: 8.7, year: 2025 })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await officialInflation(db, 'RUB', later(31), fetchImpl)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('takes the euro area for EUR, and never the figure of another currency', async () => {
    const db = createTestDb()
    await officialInflation(db, 'RUB', NOW, source(8.7))
    expect(await officialInflation(db, 'EUR', NOW, null)).toBeNull()
    const euro = source(2.466)
    expect(await officialInflation(db, 'EUR', NOW, euro)).toEqual({ ratePct: 2.5, year: 2025 })
    expect(String(euro.mock.calls[0][0])).toContain('/country/XC/')
  })

  it('has none for a country without data or with an old figure', async () => {
    expect(await officialInflation(createTestDb(), 'TWD', NOW, source(null))).toBeNull()
    expect(await officialInflation(createTestDb(), 'RUB', NOW, source(5, '2016'))).toBeNull()
  })

  it('drops a stored figure once it is too old', async () => {
    const db = createTestDb()
    expect(await officialInflation(db, 'RUB', NOW, source(5, '2023'))).toEqual({ ratePct: 5, year: 2023 })
    expect(await officialInflation(db, 'RUB', later(5), null)).toBeNull()
  })

  it('keeps the stored figure through an outage and does not ask again at once', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = createTestDb()
    await officialInflation(db, 'RUB', NOW, source(8.7))
    const down = vi.fn<typeof fetch>(async () => { throw new Error('offline') })
    expect(await officialInflation(db, 'RUB', later(40), down)).toEqual({ ratePct: 8.7, year: 2025 })
    expect(await officialInflation(db, 'RUB', later(40), down)).toEqual({ ratePct: 8.7, year: 2025 })
    expect(down).toHaveBeenCalledTimes(1)
  })
})

describe('the snapshot', () => {
  it("fills in the official figure in the family currency; the family's own one wins", async () => {
    const db = createTestDb()
    db.sqlite.exec("INSERT INTO app_settings (key, value) VALUES ('currency', 'RUB') ON CONFLICT (key) DO UPDATE SET value = 'RUB'")
    await officialInflation(db, 'RUB', NOW, source(8.7))
    expect((await getSnapshot(db, { now: NOW, download: false })).inflation).toMatchObject({ ratePct: 8.7, currency: 'RUB', year: 2025 })
    db.sqlite.exec("INSERT INTO parameters (key, value) VALUES ('inflation_rate', 12); UPDATE currencies SET inflation = 1 WHERE code = 'RUB'")
    expect((await getSnapshot(db, { now: NOW, download: false })).inflation).toMatchObject({ ratePct: 12, currency: 'RUB', year: null })
  })
})
