import { describe, expect, it } from 'vitest'
import { liquidKnown, selectedDeltas } from '../../src/domain/overviewBlocks'
import { makeSnapshot } from '../helpers/snapshot'
import { HIST } from '../helpers/history'

describe('selectedDeltas', () => {
  it('compares the month with the one before', () => {
    expect(selectedDeltas(HIST, '2026-09', new Set())).toEqual({ month: 3122 })
  })

  it('is null where the compared point does not exist', () => {
    expect(selectedDeltas(HIST, '2023-10', new Set())).toEqual({ month: null })
    expect(selectedDeltas(HIST, '2024-09', new Set())).toEqual({ month: 5908 })
    expect(selectedDeltas(HIST, '2030-01', new Set())).toEqual({ month: null })
  })
})

it('a month without a coverage row is unknown, as one whose row says so', () => {
  const s = makeSnapshot()
  expect(liquidKnown(s)).toBe(true)
  expect(liquidKnown({ ...s, capitalCoverage: [] })).toBe(false)
  expect(liquidKnown({ ...s, capitalCoverage: s.capitalCoverage.map(c => ({ ...c, liquidKnown: false })) })).toBe(false)
})
