import { IconMessageCircleQuestion } from '@tabler/icons-react'
import { lazyWithChunks } from '../../i18n/lazyWithChunks'
import type { ClientModule } from '../client'

// The pages sit right in the routes: this file exports no component, and a named lazy here breaks fast refresh.
// Their texts are a locale chunk (src/locales/advisor/), loaded together with the page: the page never renders raw keys.
// /advisor/connect is where Claude's sign-in lands (/oauth/authorize redirects to it); the menu does not list it.
export const advisorClient: ClientModule = {
  key: 'advisor',
  routes: [
    {
      section: 'dashboard', path: '/advisor', noAmounts: true, group: 'planning', bottomBar: 80, title: 'modules.advisor.title', icon: IconMessageCircleQuestion, order: 60,
      page: lazyWithChunks(() => import('./AskClaudePage').then(m => ({ default: m.AskClaudePage })), 'advisor', 'records'),
    },
    {
      section: 'settings', path: '/advisor/connect', title: 'modules.advisor.connect.title', icon: IconMessageCircleQuestion, order: 90, menu: false,
      page: lazyWithChunks(() => import('./ConnectPage').then(m => ({ default: m.ConnectPage })), 'advisor'),
    },
    {
      section: 'settings', path: '/settings/claude', area: '/settings/general', menu: false, title: 'modules.advisor.connect.title', icon: IconMessageCircleQuestion, order: 25,
      page: lazyWithChunks(() => import('./ClaudeSettingsPage').then(m => ({ default: m.ClaudeSettingsPage })), 'advisor'),
    },
  ],
  statementsPath: '/settings/claude',
  // a sign-in switch ends Claude's connections: the warning in Family and access, with the page texts' chunk
  signInSwitchNotice: lazyWithChunks(() => import('./SwitchNotice').then(m => ({ default: m.SwitchNotice })), 'advisor'),
}
