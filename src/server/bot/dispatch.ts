// Who hears an update: the core handlers in order, until one takes it.
import { errorType, logEvent } from '../log'
import { handleFamilyTelegram } from '../familyTelegramBot'
import type { Database } from '../db'
import { answerCallback } from './telegram'
import type { BotUpdate } from './updates'

/** true: the update was this handler's and nobody else hears it */
type BotHandler = (update: BotUpdate) => Promise<boolean>

/**
 * core: the core's own handlers, in order (sign-in through the bot). A button press nobody takes is answered with nothing,
 * so Telegram stops its spinner. The bot runs only on the family server, never in the demo.
 */
export function createBotDispatcher({ db, token, core = [], fetchImpl, botUsername = () => null }: {
  db: Database; token: string; core?: readonly BotHandler[]; fetchImpl?: typeof fetch; botUsername?: () => string | null
}): (update: BotUpdate) => Promise<void> {
  return async update => {
    for (const handler of core) if (await handler(update)) return
    if (await handleFamilyTelegram(update, { db, token, username: botUsername(), fetchImpl })) return
    if (update.kind !== 'callback') return
    try {
      await answerCallback(token, update.id, fetchImpl)
    } catch (err) {
      logEvent('ERROR', 'monido.telegram.callback_failed', 'Telegram callback answer failed', { 'error.type': errorType(err) })
    }
  }
}
