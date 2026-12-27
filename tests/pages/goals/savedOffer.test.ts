import { savedOffer, type PreviewContext } from '../../../src/pages/goals/goalRows'
import type { GoalFields } from '../../../src/pages/goals/GoalForm'

const data = (over: Partial<GoalFields> = {}): GoalFields => ({ name: 'Fund', target: '3000', current: '', target_date: '', currency: 'USD', fire: '', ...over })
const goal = (id: string, current: number) => ({ id, name: id, target: 5000, current, target_date: '2032-12-31', currency: 'USD', emoji: null })
const context = (over: Partial<PreviewContext> = {}) => ({ goals: [goal('trip', 500), goal('fund', 0)], liquid: 2500, rates: { EUR: 0.5 }, base: 'USD', ...over }) as PreviewContext

it('offers the bank money no other goal counts, at most the target, in the goal\'s currency', () => {
  expect(savedOffer(data(), 'fund', context())).toBe(2000)
  expect(savedOffer(data({ target: '' }), 'fund', context())).toBe(2000)
  expect(savedOffer(data({ target: '1200', current: '0' }), 'fund', context())).toBe(1200)
  expect(savedOffer(data({ currency: 'EUR' }), 'fund', context())).toBe(1000)
})

it('offers nothing over an entered amount, without known or free money, or without a rate', () => {
  expect(savedOffer(data({ current: '10' }), 'fund', context())).toBeNull()
  expect(savedOffer(data(), 'fund', context({ liquid: null }))).toBeNull()
  expect(savedOffer(data(), 'fund', context({ liquid: 400 }))).toBeNull()
  expect(savedOffer(data({ currency: 'GBP' }), 'fund', context())).toBeNull()
})
