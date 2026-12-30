import { screen } from '@testing-library/react'
import { Goals } from '../../src/pages/Goals'
import { resetAuth } from '../../src/lib/authState'
import { goalsSnapshot } from '../helpers/goals'
import { renderWithSnapshot, stubSnapshotFetch } from '../helpers/render'
vi.mock('../../src/components/charts/echarts', () => import('../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../helpers/echartsStub'))
afterEach(resetAuth)
const trip = { rowid: 4, id: 'trip', name: 'Trip', target: 5000, current: 1000, target_date: '2033-06-30', currency: 'EUR' }
afterEach(() => window.history.replaceState(null, '', '/'))
it('keeps a long goal name whole in the list, the head and the queue', () => {
  stubSnapshotFetch()
  const name = 'LongGoal'.repeat(35)
  renderWithSnapshot(<Goals />, goalsSnapshot({ goals: [{ ...trip, name, currency: 'USD', emoji: null }, { ...trip, id: 'second', name: 'Second', currency: 'USD', emoji: null }] }))
  expect(screen.getAllByText(name)).toHaveLength(3)
})
