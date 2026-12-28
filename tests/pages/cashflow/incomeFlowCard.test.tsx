import { fireEvent, screen } from '@testing-library/react'
import { flowMonths, periodMonths } from '../../../src/domain/cashflowPeriod'
import type { CashflowRowBase, FlowExtra } from '../../../src/domain/types'
import { IncomeFlowCard } from '../../../src/pages/cashflow/IncomeFlowCard'
import { demoFamilyData } from '../../helpers/demoFamily'
import { renderWithSnapshot } from '../../helpers/render'

const { snapshot } = await demoFamilyData()
const YEAR = periodMonths(flowMonths(snapshot.cashflow.rows), '2026-09', 'year')
const fmt = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`

function render(props: Partial<Parameters<typeof IncomeFlowCard>[0]> = {}) {
  renderWithSnapshot(<IncomeFlowCard rows={snapshot.cashflow.rows} extras={snapshot.flowExtras} months={YEAR} members={snapshot.members}
    periodName="October 2025–September 2026" fmt={fmt} splitTo={m => `/cashflow/categories?month=${m}`} {...props} />, snapshot)
  return screen.getByRole('region', { name: 'Where the income went' })
}
/** A family of one with one month: its income, its expenses and its extra */
const month = (income: number, expense: number, extra: Partial<Exclude<FlowExtra, { noRate: true }>> = {}) => ({
  months: ['2026-01'],
  rows: [{ month: '2026-01', bank: 'Lumiora', member: 'Ryan', currency: 'USD', active: income, passive: 0, expense, activeBase: income, passiveBase: 0, expenseBase: expense }] as CashflowRowBase[],
  extras: [{ month: '2026-01', member: null, payments: 0, principal: 0, invested: 0, mandatory: 0, optional: 0, newLoans: [], ...extra }] as FlowExtra[],
})
const figures = () => Object.fromEntries([...document.querySelectorAll('.cf-flow__columns dl > div')].map(d => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]))

describe('IncomeFlowCard', () => {
  it('one sentence whose amounts add up to the income, and the parts with their shares of it', () => {
    const card = render()
    expect(screen.getByText('Out of $175,050 of income you spent $133,105, saved $30,861 and paid down $11,084 of debt.')).toBeInTheDocument()
    expect(figures()).toEqual({
      Saved: '$30,861', 'Stayed on accounts': '$26,661', Invested: '$4,200', 'Paid down debt': '$11,084',
      Spent: '$133,105', Mandatory: '$52,890', 'Loan interest': '$25,693', Optional: '$38,600', 'Not split by category, Split': '$15,922',
    })
    expect(card.querySelector('.cf-flow__bar')).toHaveAccessibleName('Saved 17.6%, Paid down debt 6.3%, Spent 76%')
    expect(screen.getByRole('link', { name: 'Split' })).toHaveAttribute('href', expect.stringContaining('/cashflow/categories?month=2026-09'))
  })

  it('no loan: the sentence and the list leave the debt out; no deposits: nothing under Saved', () => {
    render(month(1000, 400))
    expect(screen.getByText('Out of $1,000 of income you spent $400 and saved $600.')).toBeInTheDocument()
    expect(figures()).toEqual({ Saved: '$600', Spent: '$400', 'Not split by category, Split': '$400' })
  })

  it('shows one person’s income when chosen, and the family’s again', () => {
    render()
    fireEvent.click(screen.getByRole('button', { name: /Annika/ }))
    expect(screen.queryByText(/^Out of \$175,050/)).toBeNull()
    expect(screen.getByText(/^Out of \$[\d,]+ of income you spent/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Whole family' }))
    expect(screen.getByText(/^Out of \$175,050/)).toBeInTheDocument()
  })

  it('offers no people for a family of one', () => {
    render(month(1000, 400))
    expect(screen.queryByRole('button', { name: 'Whole family' })).toBeNull()
  })

  it('an overspent period says by how much what was spent and repaid passed the income, and names the loan opened', () => {
    render(month(5000, 10000, { payments: 1000, principal: 300, newLoans: ['Car loan'] }))
    expect(screen.getByText('You spent $9,700 and paid down $300 of debt, together $5,000 more than your income of $5,000: the difference was taken from your money.')).toBeInTheDocument()
    expect(screen.getByText('Loans opened in this period: Car loan.')).toBeInTheDocument()
    expect(figures()).toEqual({ 'Paid down debt': '$300', Spent: '$9,700', 'Loan interest': '$700', 'Not split by category, Split': '$9,000' })
  })

  it('money moved to investments from the accounts is told under Saved', () => {
    render(month(10000, 9000, { invested: 1500 }))
    expect(figures()).toMatchObject({ Saved: '$1,000', 'Taken from accounts': '$500', Invested: '$1,500' })
  })

  it('a masking fmt masks every amount; the shares stay', () => {
    const card = render({ fmt: () => '•••' })
    expect(card).not.toHaveTextContent(/\$\d/)
    expect(card).toHaveTextContent('17.6%')
  })

  it('a month whose categories exceed its amounts is named with the way to fix it; a viewer gets no link', () => {
    render(month(1000, 400, { linesExceed: true }))
    expect(screen.getByRole('link', { name: 'Fix the categories of January 2026' })).toBeInTheDocument()
  })

  it('a viewer gets no links', () => {
    render({ splitTo: null })
    expect(screen.queryByRole('link')).toBeNull()
  })

  it.each([
    ['a missing rate', { extras: [{ month: '2026-01', member: null, noRate: true as const }] }, 'Some amounts have no exchange rate, so the picture is not drawn.'],
    ['no income and no expenses', month(0, 0), 'Nothing came in during October 2025–September 2026.'],
  ])('says so instead of a picture: %s', (_, props, text) => {
    render({ ...month(1000, 400), ...props })
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(document.querySelector('.cf-flow__bar')).toBeNull()
  })
})
