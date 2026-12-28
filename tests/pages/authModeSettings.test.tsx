import { screen } from '@testing-library/react'
import type { AuthSettingsView, UsersView } from '../../src/domain/api'
import { resetAuth, setAuth } from '../../src/lib/authState'
import { SignInSettings } from '../../src/pages/settings/SignInSettings'
import { authSettingsView } from '../helpers/authSettings'
import { jsonResponse, stubApi } from '../helpers/http'
import { renderAdmin } from '../helpers/render'

function render(mode: AuthSettingsView['mode'], locked = false) {
  const users: UsersView = { mode, bot: { configured: false, username: null, problem: null }, meId: null, users: [], provider: null }
  stubApi().answer({ 'GET /api/auth-settings': () => jsonResponse(authSettingsView({ mode, locked })) })
  return renderAdmin(<SignInSettings users={users} />)
}

beforeEach(() => setAuth({ mode: 'password', authenticated: true, me: { name: null, rights: { edit: true, manage: true } } }))
afterEach(() => resetAuth())

it.each(['password', 'telegram'] as const)('offers the password, Telegram and the identity provider in %s mode', async mode => {
  render(mode)
  expect(await screen.findByRole('combobox', { name: 'Sign-in method' })).toBeEnabled()
  expect(screen.getAllByRole('option').map(option => option.getAttribute('value'))).toEqual(['password', 'telegram', 'oidc'])
})

it('with sign-in off says so plainly and links to how to turn it on, with nothing to pick', async () => {
  render('none', true)
  expect(await screen.findByText('There is no password: anyone who opens this address sees everything and can change it.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'How to turn sign-in on' })).toHaveAttribute('href', expect.stringContaining('#turning-sign-in-on'))
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.queryByRole('dialog')).toBeNull()
})
