import { lazyWithChunks } from '../../i18n/lazyWithChunks'
import { IconHeartbeat } from '@tabler/icons-react'
import { HEALTH_KEYS, isIndependenceMetric } from '../../domain/health'
import { currentLanguage } from '../../i18n/client'
import { healthValueText } from '../../lib/healthCard'
import { zoneTitle } from '../../lib/metricText'
import type { ClientModule } from '../client'
import { StabilityCard } from './StabilityCard'

// The page sits right in the route: this file exports no component, and a named lazy here breaks fast refresh
export const healthClient: ClientModule = {
  key: 'health',
  overview: {
    // only what is really wrong: a stability metric in the red (the amber ones stay on the Health page; independence is not a to-do),
    // each with the number and the word of its row on the Health page
    todo: (s, t) => (s.health
      ? HEALTH_KEYS.flatMap(key => {
        const metric = s.health!.metrics[key]
        if (metric?.zone !== 'red' || metric.value === null || isIndependenceMetric(key)) return []
        const context = key === 'savings_rate' && metric.value < 0 ? 'overspent' : undefined
        return [{ key: `health-${key}`, to: '/health', icon: IconHeartbeat,
          label: t(`modules.health.todo.${key}`, { context, value: healthValueText(key, metric.value), zone: zoneTitle(metric.zone).toLocaleLowerCase(currentLanguage()) }) }]
      })
      : []),
    cards: [{ placement: 'beside', order: 40, Card: StabilityCard, visible: s => s.history.length > 0 }],
  },
  routes: [{
    section: 'dashboard', path: '/health', group: 'planning', bottomBar: 70, bottomBarTitle: 'modules.health.short', title: 'modules.health.route', icon: IconHeartbeat, order: 50,
    page: lazyWithChunks(() => import('./HealthPage').then(m => ({ default: m.HealthPage })), 'planning'),
  }],
}
