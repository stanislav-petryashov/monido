import { useState } from 'react'
import { act, fireEvent, screen } from '@testing-library/react'
import { ForecastPanel } from '../../../src/components/finance/ForecastPanel'
import { makeSnapshot } from '../../helpers/snapshot'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../../helpers/render'
import { t } from '../../../src/i18n/client'

vi.mock('../../../src/components/charts/echarts', () => import('../../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../../helpers/echartsStub'))
beforeEach(stubSnapshotFetch)

const label = (key: string, money = true) => `${t(`financialQuestions.forecast.${key}`)}${money ? ' (USD)' : ''}`
const field = (key: string, money = true) => screen.getByLabelText(label(key, money))
const answer = (container: HTMLElement) => container.querySelector('.financial-question__answer')

/** 7500 at hand, 1500 of expenses and 2000 of income a month */
function family(over: Partial<ReturnType<typeof makeSnapshot>> = {}) {
  const s = makeSnapshot({ moneyAtHand: 7500, ...over })
  s.cashflow.avg12m = { ...s.cashflow.avg12m, incomePerMonth: 2000, expensePerMonth: 1500 }
  return s
}
const draw = (s = family()) => renderWithSnapshot(<ForecastPanel snapshot={s} />, s)

it('says at once how long the money lasts without income, or with half of it', () => {
  const { container } = draw()
  expect(screen.getByRole('button', { name: 'No income at all' })).toHaveAttribute('aria-pressed', 'true')
  expect(answer(container)).toHaveTextContent('Lasts 5 mo.')
  expect(screen.getByText('Counted from $7,500 that can be taken at once and usual expenses of $1,500 a month.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Half the income' }))
  expect(answer(container)).toHaveTextContent('Lasts 15 mo.')
  expect(field('incomeLossPct', false)).toHaveValue('50')
})

it('says the money does not run out when half the income covers the expenses', () => {
  const s = family()
  s.cashflow.avg12m = { ...s.cashflow.avg12m, incomePerMonth: 3000 }
  const { container } = draw(s)
  fireEvent.click(screen.getByRole('button', { name: 'Half the income' }))
  expect(answer(container)).toHaveTextContent('Half the income covers the usual expenses: the money will not run out.')
})

it('keeps the amounts and dates closed, filled from the same figures; an edit answers for itself until a scenario is pressed', () => {
  const { container } = draw()
  expect(screen.getByText('Adjust amounts and dates').closest('details')).not.toHaveAttribute('open')
  expect(field('starting')).toHaveValue('7,500')
  expect(field('income')).toHaveValue('2,000')
  expect(field('expense')).toHaveValue('1,500')
  expect(field('incomeLossPct', false)).toHaveValue('100')
  expect(field('lossMonths', false)).toHaveValue('12')
  fireEvent.change(field('starting'), { target: { value: '3000' } })
  expect(answer(container)).toHaveTextContent('The money runs out in September 2031.')
  expect(screen.getByRole('button', { name: 'No income at all' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByText(/^Counted from/)).toBeNull()
  fireEvent.change(field('starting'), { target: { value: '90000' } })
  expect(answer(container)).toHaveTextContent('The money does not run out within 12 months.')
  fireEvent.click(screen.getByRole('button', { name: 'No income at all' }))
  expect(answer(container)).toHaveTextContent('Lasts 5 mo.')
  expect(field('starting')).toHaveValue('7,500')
})

it('without the money or the expenses offers no scenario, says what is missing, and still counts typed amounts', () => {
  const { container } = draw(family({ moneyAtHand: null }))
  expect(answer(container)).toHaveTextContent(t('financialQuestions.forecast.needInputs'))
  expect(screen.queryByRole('button', { name: 'No income at all' })).toBeNull()
  expect(screen.getByRole('link', { name: t('financialQuestions.reserveLink') })).toHaveAttribute('href', '/available-money')
  for (const [key, value] of [['starting', '3000'], ['income', '2000'], ['expense', '1500']]) fireEvent.change(field(key), { target: { value } })
  expect(answer(container)).toHaveTextContent('The money runs out in September 2031.')
})

it('a changed answer about an account starts the draft again', () => {
  let change: (s: ReturnType<typeof family>) => void = () => {}
  function Host() {
    const [s, set] = useState(() => family())
    change = set
    return <ForecastPanel snapshot={s} />
  }
  const { container } = renderWithSnapshot(<Host />, family())
  fireEvent.change(field('starting'), { target: { value: '1' } })
  act(() => change(family({ moneyAtHand: 3000 })))
  expect(answer(container)).toHaveTextContent('Lasts 2 mo.')
  expect(field('starting')).toHaveValue('3,000')
})

it('does not render financial input values or category names in privacy mode', () => {
  stubPrivacyOn()
  const { container } = draw()
  expect(container.querySelector('input')).toBeNull()
  expect(container.querySelector('canvas')).toBeNull()
  expect(container.textContent).not.toMatch(/7,?500|Lasts/)
})

it('reports invalid scenario bounds without presenting a financial result', () => {
  const { container } = draw()
  fireEvent.change(field('incomeLossPct', false), { target: { value: '101' } })
  fireEvent.blur(field('incomeLossPct', false))
  expect(field('incomeLossPct', false)).toHaveAccessibleDescription(t('financialQuestions.forecast.invalidInputs'))
  expect(answer(container)).toHaveTextContent(t('financialQuestions.forecast.invalidInputs'))
  expect(screen.queryByText(t('financialQuestions.forecast.results'))).toBeNull()
  fireEvent.change(field('incomeLossPct', false), { target: { value: '100' } })
  expect(field('incomeLossPct', false)).not.toHaveAttribute('aria-invalid')
})

it('formats money while keeping an empty forecast field empty', () => {
  draw()
  fireEvent.change(field('starting'), { target: { value: '1234567' } })
  expect(field('starting')).toHaveValue('1,234,567')
  fireEvent.change(field('starting'), { target: { value: '' } })
  expect(field('starting')).toHaveValue('')
})
