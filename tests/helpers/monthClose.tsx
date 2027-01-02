import { fireEvent, screen } from '@testing-library/react'
import { DataPage } from '../../src/pages/admin/DataPage'
import { MonthCloseView } from '../../src/pages/admin/MonthCloseView'
import type { MonthCloseState, SpendingRecords, CatchUpState } from '../../src/domain/api'
import { jsonResponse } from './http'
import { renderAdmin } from './render'
import { makeSnapshot } from './snapshot'

// the month-close wizard's fixture, shared by tests/components/monthClose/*

export const account = (name: string) => ({
  name, member: 'Robin', currency: 'RUB', class: 'bank' as const,
  balance: null, active: null, passive: null, expense: null, closing: false, added: false,
})
export const base: MonthCloseState = {
  queue: ['2031-06', '2031-07'], catchUp: false, month: '2031-06',
  rows: [account('Quillmark Bank'), account('Deposit')],
  loanPayments: [],
  hints: { '["Quillmark Bank","Robin"]': 5800, '["Deposit","Robin"]': 500 },
  flowHints: {},
  totals: [],
  check: null,
  problems: [
    { key: '["Quillmark Bank","Robin"]', name: 'Quillmark Bank', member: 'Robin', problem: { code: 'missing' as const, fields: ['balance' as const] } },
    { key: '["Deposit","Robin"]', name: 'Deposit', member: 'Robin', problem: { code: 'missing' as const, fields: ['balance' as const] } },
  ],
  draftRevision: 'revision-1', draftSavedAt: null, lastClosed: { month: '2031-05', reopenable: false }, nextOpensOn: null,
  incomplete: [], suggested: [], strayRows: 0, members: ['Robin'], currencies: ['RUB'], flows: true,
  history: { endsAt: '2031-04', until: '2031-07', imported: null, accounts: [{ name: 'Quillmark Bank', member: 'Robin', class: 'bank', currency: 'RUB' }] },
}

/** The Cash flow module's records with nothing in them: what the wizard's breakdown reads by default */
export const noSpending: SpendingRecords = { categories: [], accounts: [], sources: [] }

/** GET /api/month-close returns state (GET /api/spending — `spending`, GET the catch-up grid — `catchUp`, GET /api/snapshot — `snapshot`); other requests go to onRequest (returns a new state or throws). */
export function stubState(state: MonthCloseState, onRequest?: (url: string, init: RequestInit) => MonthCloseState, spending: SpendingRecords = noSpending, catchUp: CatchUpState | null = null, snapshot: () => Response | Promise<Response> = () => jsonResponse(makeSnapshot())) {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/api/spending' && (!init?.method || init.method === 'GET')) return jsonResponse(spending)
    if (url === '/api/month-close/catch-up' && (!init?.method || init.method === 'GET')) return jsonResponse({ grid: catchUp })
    if (url.startsWith('/api/snapshot')) return snapshot()
    if (!init?.method || init.method === 'GET') return jsonResponse(state)
    try { return jsonResponse(onRequest ? onRequest(url, init) : state) } catch (e) { return jsonResponse({ error: (e as Error).message }, 500) }
  }))
}

export const renderScreen = () => renderAdmin(<DataPage screen={MonthCloseView} />)

/** “Close <month>” can be pressed: not disabled (a write running) and not blocked (aria-disabled: it keeps the focus, so its reason is read out) */
export const closable = (button: HTMLElement) => !button.matches(':disabled') && button.getAttribute('aria-disabled') !== 'true'

/** The summary's count: "filled, 1 of 2 accounts" */
export const barFigure = () => document.querySelector('.figure-meter__label')?.textContent ?? null

/** Opens an account's income and expenses and returns the button there that splits them by category */
export async function breakDownButton(name: string) {
  const toggle = await screen.findByRole('button', { name: (label: string) => label.endsWith(`Income and expenses: ${name}`) })
  if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle)
  return screen.findByRole('button', { name: `By category: ${name}` })
}

/** The lines of the obstacles card, each as its whole text (an account's name in it is a link) */
export const obstacleLines = (list: HTMLElement) => [...list.querySelectorAll('li')].map(li => li.textContent)
