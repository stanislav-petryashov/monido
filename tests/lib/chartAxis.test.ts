import { niceAxis, spread } from '../../src/lib/chartAxis'

it.each([
  [[31.9e6, 8.2e6], { min: 0, max: 40e6, step: 10e6 }],
  [[160, 20], { min: 0, max: 200, step: 50 }],
  [[], { min: 0, max: 1, step: 1 }],
  [[0, 0], { min: 0, max: 1, step: 1 }],
  [[300, -50], { min: -100, max: 300, step: 100 }],
])('an axis of round steps from zero for %j', (values, axis) => {
  expect(niceAxis(values)).toEqual(axis)
})

it('labels that would cover each other move apart, in their order, within the height', () => {
  expect(spread([10, 100, 200], 40, 220)).toEqual([10, 100, 200])
  expect(spread([100, 110, 120], 40, 220)).toEqual([100, 140, 180])
  expect(spread([210, 205, 215], 40, 220)).toEqual([180, 140, 220])
})
