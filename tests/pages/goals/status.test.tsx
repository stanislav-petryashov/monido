import { render } from '@testing-library/react'
import { FigureMeter } from '../../../src/components/ui/FigureMeter'
import { GoalStatus } from '../../../src/pages/goals/GoalStatus'
import type { GoalLine } from '../../../src/pages/goals/view'
import type { GoalAllocation } from '../../../src/domain/types'
import { loadLocaleChunk } from '../../../src/i18n/client'

beforeAll(() => loadLocaleChunk('planning'))
const lineWith = (alloc: Partial<GoalAllocation>): GoalLine => ({
  id: 'trip', name: 'Trip', isFire: false, order: 1, stages: null, atDeadline: null, due: null,
  item: { id: 'trip', name: 'Trip', target: 1000, current: 0, target_date: '2030-06-30', emoji: null, currency: 'USD', targetBase: 1000, currentBase: 0 },
  alloc: { goal: { id: 'trip', name: 'Trip', target: 1000, current: 0, target_date: '2030-06-30', emoji: null, currency: 'USD' }, progressPct: 0, monthsToDeadline: 40, requiredMonthlyBase: 25, allocBase: 0, shares: [], status: 'unreachable', projectedDate: null, ...alloc },
})

const show = (line: GoalLine) => render(<GoalStatus line={line} />).container

it('a goal reached late or never has a warning, one on time a check; the words are for a screen reader', () => {
  const never = show(lineWith({ unreachableReason: 'no_savings' }))
  expect(never).toHaveTextContent('will not be reached')
  expect(never.querySelector('.gl-late')).not.toBeNull()
  const late = show(lineWith({ status: 'at_risk', projectedDate: '2031-01' }))
  expect(late).toHaveTextContent('late: January 2031')
  expect(late.querySelector('.sr-only')).toHaveTextContent('late:')
  expect(late.querySelector('.gl-late svg')).not.toBeNull()
  const onTime = show(lineWith({ status: 'on_track', projectedDate: '2030-05' }))
  expect(onTime).toHaveTextContent('on time: May 2030')
  expect(onTime.querySelector('.gl-late')).toBeNull()
  expect(onTime.querySelector('svg')).not.toBeNull()
})

it('a deadline that has come is a chip: neutral this month, an error once it has passed', () => {
  const at = { monthsToDeadline: 0, status: 'at_risk', projectedDate: '2030-07' } as const
  const now = show({ ...lineWith(at), due: 'thisMonth' })
  expect(now.textContent).toBe('this month')
  expect(now.querySelector('.chip')).toHaveAttribute('data-color', 'secondary')
  const passed = show({ ...lineWith(at), due: 'passed' })
  expect(passed.textContent).toBe('deadline passed')
  expect(passed.querySelector('.chip')).toHaveAttribute('data-color', 'error')
})

it('a labelled tick stands on the bar, and its words are in the value', () => {
  const { container } = render(<FigureMeter value="8.5%" label="$5 of $60" pct={8.5} valueText="8.5%. By the deadline 83%" tick={83} tickLabel="by the deadline 83%" />)
  expect(container.querySelector('.bar-tick__label')).toHaveTextContent('by the deadline 83%')
})
