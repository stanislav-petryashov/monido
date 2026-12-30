import { fireEvent, screen } from '@testing-library/react'
import { Schedule } from '../../../src/pages/admin/loans/view/Schedule'
import { computeSchedule } from '../../../src/domain/loans'
import { renderWithClient } from '../../helpers/render'

describe('the loan schedule table', () => {
  it('exposes the loan schedule as a named keyboard scrolling region', () => {
    const schedule = computeSchedule({ rowid: 1, name: 'Loan', principal: 1000, rate: 0, term_months: 2, monthly_payment: 500, issue_date: '2026-01-01', payment_day: 1, currency: 'USD', member: 'A', type: 'consumer', status: 'active', closed_date: null }, [])
    renderWithClient(<Schedule schedule={schedule} currentIdx={0} currency="USD" />)
    fireEvent.click(screen.getByRole('button', { name: 'Full schedule' }))
    expect(screen.getAllByRole('region', { name: 'Payment schedule' }).some(el => el.getAttribute('tabindex') === '0' && el.querySelector('table'))).toBe(true)
  })

})
