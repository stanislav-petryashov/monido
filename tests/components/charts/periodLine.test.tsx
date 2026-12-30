import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PeriodLine } from '../../../src/components/charts/PeriodLine'

const dot = (from: string) => {
  const { container } = render(<PeriodLine points={[{ month: '2026-10', value: 90 }, { month: '2026-11', value: 100 }, { month: '2026-12', value: null }]} from={from} fmtCompact={String} label="Net worth" />)
  return container.querySelector('.wchart__dot')!
}

it('marks the last known value blue only inside the chosen period', () => {
  expect(dot('2026-11')).not.toHaveClass('wchart__dot--before')
  expect(dot('2026-12')).toHaveClass('wchart__dot--before')
})
