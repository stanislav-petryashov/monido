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
    // one row when some goals miss their deadlines; none while the savings are unknown (their status is then null)
    todo: (s, t) => {
      const count = s.goals.plan.allocations.filter(missesDeadline).length
      return count === 0 ? [] : [{ key: 'goals-late', to: '/goals', icon: IconTarget, label: t('modules.goals.todoLate', { count }) }]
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
