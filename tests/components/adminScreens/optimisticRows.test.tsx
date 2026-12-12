import { createElement, type ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it } from 'vitest'
import type { AdminRows } from '../../../src/domain/api'
import { optimisticRows, useAdminRows } from '../../../src/pages/admin/useAdminRows'

type Payment = { id: number; amount: number }
const stored: Payment[] = [{ id: 1, amount: 100 }, { id: 2, amount: 200 }]
const KEY = ['admin', 'early_payments']

function cachedRows() {
  const client = new QueryClient()
  client.setQueryData(KEY, { columns: [], rows: stored })
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children)
  const { setRows } = renderHook(() => useAdminRows<Payment>('early_payments', false), { wrapper }).result.current
  return { setRows, rows: () => client.getQueryData<AdminRows<Payment>>(KEY)?.rows }
}

// The query cache keeps a structurally shared copy of a changed list, not the array the update returned
it.each([
  ['an edit', (rows: Payment[]) => rows.map(r => (r.id === 1 ? { ...r, amount: 150 } : r))],
  ['a deletion', (rows: Payment[]) => rows.filter(r => r.id !== 2)],
])('a failed write takes %s back out of the cached rows', async (_, update) => {
  const cache = cachedRows()
  await act(() => optimisticRows(stored, cache.setRows, update, () => {
    expect(cache.rows()).toEqual(update(stored))
    return Promise.resolve(false)
  }))
  expect(cache.rows()).toEqual(stored)
})

it('keeps rows that a later write put in the cache while the failed one was in flight', async () => {
  const cache = cachedRows()
  const later = [{ id: 3, amount: 300 }]
  await act(() => optimisticRows(stored, cache.setRows, rows => rows.slice(1), () => {
    cache.setRows(later)
    return Promise.resolve(false)
  }))
  expect(cache.rows()).toEqual(later)
})
