import { statusLine } from '../../../src/pages/goals/text'
import type { GoalLine } from '../../../src/pages/goals/view'
import type { GoalAllocation } from '../../../src/domain/types'
import { loadLocaleChunk, t } from '../../../src/i18n/client'

beforeAll(() => loadLocaleChunk('planning'))
const lineWith = (alloc: Partial<GoalAllocation>): GoalLine => ({
  id: 'trip', name: 'Trip', isFire: false, order: 1, stages: null, atDeadline: null,
  item: { id: 'trip', name: 'Trip', target: 1000, current: 0, target_date: '2030-06-30', emoji: null, currency: 'USD', targetBase: 1000, currentBase: 0 },
  alloc: { goal: { id: 'trip', name: 'Trip', target: 1000, current: 0, target_date: '2030-06-30', emoji: null, currency: 'USD' }, progressPct: 0, monthsToDeadline: 40, requiredMonthlyBase: 25, allocBase: 0, shares: [], status: 'unreachable', projectedDate: null, ...alloc },
})

it('a goal reached late or never is not on time', () => {
  expect(statusLine(t, lineWith({ unreachableReason: 'no_savings' }))).toEqual({ text: 'will not be reached', late: true })
  expect(statusLine(t, lineWith({ status: 'at_risk', projectedDate: '2031-01' }))).toEqual({ text: 'late: planned for January 2031', late: true })
  expect(statusLine(t, lineWith({ status: 'on_track', projectedDate: '2030-05' }))).toEqual({ text: 'on time: planned for May 2030', late: false })
})
