import { progressOf, type GoalLine } from '../../../src/pages/goals/view'

it('a goal saved past its target is done, not more than done', () => {
  const line = (progressPct: number | null) => ({ item: { current: 220, target: 200 }, alloc: progressPct === null ? null : { progressPct } }) as unknown as GoalLine
  expect(progressOf(line(110))).toBe(100)
  expect(progressOf(line(null))).toBe(100)
  expect(progressOf(line(36.7))).toBe(36.7)
})
