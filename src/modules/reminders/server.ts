// The server side of reminders: /api/reminders* and the hourly run.
import { errorJson, guard, readJson, requireRight } from '../../server/http'
import type { ServerModule } from '../server'
import { getReminders, runScheduled, saveSchedule, sendTest, unlinkChat } from './reminders'

export const remindersServer: ServerModule = {
  key: 'reminders',
  async api(request, { db, env, url, actor }) {
    const match = url.pathname.match(/^\/api\/reminders(?:\/(link|test-recipient))?$/)
    if (!match) return null
    const route = `${request.method} ${match[1] ?? ''}`
    return guard(request, { tag: 'reminders' }, async () => {
      if (route === 'GET ') return getReminders(db, env)
      // the core does not know this module's paths, so it checks its own writes
      if (request.method !== 'GET') requireRight(actor, 'manage')
      if (route === 'PUT ') return saveSchedule(db, env, await readJson(request))
      if (route === 'DELETE link') return unlinkChat(db, env)
      if (route === 'POST test-recipient') {
        const body = await readJson(request) as { recipientId?: unknown } | null
        return sendTest(db, env, body?.recipientId ?? null)
      }
      return errorJson('method_not_allowed', 405)
    })
  },
  async scheduled({ db, env }) { await runScheduled(db, env) },
}
