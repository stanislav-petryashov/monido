// The Accounts detail's figures: the balance and the facts beside it.
import { screen, within } from '@testing-library/react'
import { accountStats } from '../../../src/domain/accountStats'
import { AccountSummary } from '../../../src/pages/admin/accounts/AccountSummary'
import { renderWithClient, stubPrivacyOn } from '../../helpers/render'

/** Thirteen month ends up to May 2031: a year ago 9 600, the minimum 8 180 in December, 8 800 in April, then 10 520 */
const balances = [9600, 9500, 9450, 9300, 9200, 9000, 9450, 8180, 9310, 9240, 9160, 8800, 10520]
  .map((value, i) => ({ month: `20${i < 8 ? '30' : '31'}-${String(((i + 4) % 12) + 1).padStart(2, '0')}`, value }))
const stats = accountStats(balances, [], '2031-05')
const USD = { valueBase: 10520, currency: 'USD', date: '2031-05-31' }

const terms = () => screen.getAllByRole('term').map(t => t.textContent)
const figure = (label: string) => screen.getByText(label).parentElement!.textContent

describe('AccountSummary', () => {
  it('names the owner and the day of the balance, then the change over the month and the year', () => {
    renderWithClient(<AccountSummary stats={stats} month="2031-05" member="Robin" currency="USD" base={USD} />)
    expect(figure('Robin, balance on May 31')).toBe('Robin, balance on May 31$10,520')
    expect(terms()).toEqual(['Over the month', 'Over the year+9.6%'])
    expect(within(screen.getByLabelText('The account in figures')).getAllByRole('definition').map(d => d.textContent)).toEqual(['+$1,720', '+$920'])
  })

  it('a foreign account adds its value in the snapshot currency at the snapshot\'s rate and date', () => {
    renderWithClient(<AccountSummary stats={stats} month="2031-05" member="" currency="EUR" base={{ ...USD, valueBase: 12121 }} />)
    expect(figure('Balance on May 31')).toBe('Balance on May 31€10,520≈ $12,121 at the rate of May 31, 2031')
  })

  it('leaves out a change it cannot know', () => {
    renderWithClient(<AccountSummary stats={accountStats(balances.slice(-1), [], '2031-05')} month="2031-05" member="Robin" currency="USD" base={USD} />)
    expect(screen.queryByRole('term')).toBeNull()
  })

  it('gives an investment account its return, or says what is needed for it', () => {
    const { rerender } = renderWithClient(<AccountSummary stats={stats} month="2031-05" member="" currency="USD" base={USD} ret={null} />)
    expect(terms()[2]).toBe('Return per yearenter what was put in or taken out in Close month')
    rerender(<AccountSummary stats={stats} month="2031-05" member="" currency="USD" base={USD} ret={{ annualRate: 0.081, gain: 640, firstMonth: '2030-05', months: 12 }} />)
    expect(terms()[2]).toBe('Return per yearearned +$640 since May 2030')
    expect(screen.getByText('+8.1%')).toBeInTheDocument()
  })

  it('masks every amount in privacy mode, the percentages stay', () => {
    stubPrivacyOn()
    const { container } = renderWithClient(<AccountSummary stats={stats} month="2031-05" member="" currency="EUR" base={{ ...USD, valueBase: 12121 }} />, { dashboard: true })
    expect(container.textContent).not.toMatch(/\d,\d{3}/)
    expect(container.textContent).toContain('+9.6%')
  })
})
