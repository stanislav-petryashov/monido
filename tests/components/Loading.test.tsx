import { act, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { browser } from '../../src/lib/browser'
import { Loading } from '../../src/components/ui/Loading'
import { LoadingScreen } from '../../src/pages/admin/ui/LoadingScreen'

it('shows placeholders, never the word: a page skeleton, a section\'s lines or nothing before the shell', () => {
  // the word stays for a screen reader only
  const { rerender, container } = render(<Loading />)
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(screen.getByText('Loading…')).toHaveClass('sr-only')
  expect(container.querySelectorAll('.skeleton-card')).not.toHaveLength(0)
  rerender(<Loading className="reminder-state" />)
  expect(screen.getByRole('status')).toHaveClass('reminder-state')
  expect(screen.getByText('Loading…')).toHaveClass('sr-only')
  expect(container.querySelectorAll('.skeleton-lines .skeleton')).toHaveLength(3)
  rerender(<Loading quiet />)
  expect(screen.getByRole('status')).toHaveClass('sr-only')
  expect(container.querySelector('.skeleton')).toBeNull()
})

it('a page that loads for ten seconds says so and offers another try; a section does not', () => {
  vi.useFakeTimers()
  try {
    const reload = vi.spyOn(browser, 'reload').mockImplementation(() => {})
    const { rerender } = render(<Loading />)
    act(() => { vi.advanceTimersByTime(9_000) })
    expect(screen.queryByRole('alert')).toBeNull()
    act(() => { vi.advanceTimersByTime(1_000) })
    expect(screen.getByRole('alert')).toHaveTextContent('taking longer than usual')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(reload).toHaveBeenCalledOnce()
    rerender(<Loading className="empty" />)
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(screen.queryByRole('alert')).toBeNull()
  } finally { vi.useRealTimers() }
})

it('keeps the admin loading layout and announces its state', () => {
  render(<LoadingScreen action="Add" />)
  expect(screen.getByRole('status')).toHaveClass('empty')
})
