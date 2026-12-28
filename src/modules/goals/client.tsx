import { lazyWithChunks } from '../../i18n/lazyWithChunks'
import { IconTarget } from '@tabler/icons-react'
import { missesDeadline } from '../../domain/goals'
import type { ClientModule } from '../client'
import { GoalsRingsCard } from './GoalsRingsCard'
import { GoalsPrimary, GoalsSubtitle } from './GoalsTitle'

// Pages sit right in the route: this file exports no component, and a named lazy here breaks fast refresh
export const goalsClient: ClientModule = {
  key: 'goals',
  overview: {
    // one row naming the goals that miss their deadlines; none while the savings are unknown (their status is then null)
    todo: (s, t) => {
      const late = s.goals.plan.allocations.filter(missesDeadline).map(a => a.goal.name)
      return late.length === 0 ? [] : [{ key: 'goals-late', to: '/goals', icon: IconTarget, label: late.length === 1 ? t('modules.goals.lateOne', { name: late[0] }) : t('modules.goals.lateMany', { names: late.join(', ') }) }]
    },
    // the rings card needs goals to draw
    cards: [{ placement: 'family', order: 30, Card: GoalsRingsCard, visible: s => s.goals.items.length > 0 }],
  },
  routes: [
    {
      section: 'dashboard', path: '/goals', group: 'planning', bottomBar: 60, title: 'modules.goals.title', icon: IconTarget, order: 40,
      subtitle: GoalsSubtitle, primary: GoalsPrimary,
      page: lazyWithChunks(() => import('../../pages/Goals').then(m => ({ default: m.Goals })), 'planning', 'records'),
    },
  ],
}
