// The parts of the Telegram stand (scripts/telegramStand.ts) that do not listen on a port: where Bot API calls go, the
// server's environment, the family with linked Telegram accounts, the sign-in cookie. Development only: nothing here
// is part of the built server, and the stand never reads .env, so the real bot token stays out of it.
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { serializeSigned } from 'hono/utils/cookie'
import { buildFamily } from '../src/demo/family'
import { isoDate } from '../src/domain/dates'
import type { AuthRuntime } from '../src/server/authSettings'
import { openDatabase } from '../src/server/db'
import { writeFamily } from '../src/server/demo/writeFamily'
import { initializeSchema } from '../src/server/schema'

const TELEGRAM = 'https://api.telegram.org/'
const STAND_TOKEN = '123:stand'
const STAND_BOT = 'family_finance_stand_bot'
const SESSION_TTL_SEC = 60 * 60 * 24

/** The members, the first of them the family's manager. */
export const STAND_MEMBERS = [
  { member: 'Ryan', telegramId: '4242' },
  { member: 'Annika', telegramId: '4243' },
  { member: 'Mila', telegramId: '4244' },
] as const

/** A message the stand's own bot was asked to send or change: its text, and no token. */
export interface StandSent { method: string; chatId: string; text: string }

function offlineAnswer(method: string, body: Record<string, unknown>, nextId: () => number): unknown {
  switch (method) {
    case 'getMe': return { id: 1, is_bot: true, first_name: 'Monido stand', username: STAND_BOT }
    case 'sendMessage': return { message_id: nextId(), date: Math.floor(Date.now() / 1000), chat: { id: Number(body.chat_id), type: 'private' } }
    default: return true
  }
}

/** A long poll with nobody to hear: nothing arrives, so it waits out its timeout; an abort rejects, as a real request does. */
function emptyPoll(timeoutSec: number, signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(Response.json({ ok: true, result: [] })), timeoutSec * 1000)
    timer.unref?.()
    const stop = () => {
      clearTimeout(timer)
      reject(new DOMException('The operation was aborted', 'AbortError'))
    }
    if (signal?.aborted) stop()
    else signal?.addEventListener('abort', stop, { once: true })
  })
}

/**
 * The fetch of the stand. Calls to Telegram go to a bot in this process that says yes to everything and tells `onSend`;
 * every other address goes to `real`. Nothing reaches the real Telegram.
 */
export function standFetch(real: typeof fetch, { onSend }: { onSend?: (m: StandSent) => void } = {}): typeof fetch {
  let lastId = 500
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    if (!url.startsWith(TELEGRAM)) return real(input, init)
    const method = url.slice(url.lastIndexOf('/') + 1)
    const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown>
    if (method === 'getUpdates') return emptyPoll(Number(body.timeout) || 0, init?.signal)
    if (typeof body.text === 'string' && body.chat_id !== undefined) onSend?.({ method, chatId: String(body.chat_id), text: body.text })
    return Response.json({ ok: true, result: offlineAnswer(method, body, () => ++lastId) })
  }
}

/** The server's whole environment, built from nothing but `dataDir`: what the shell or .env hold does not get in. */
export const standEnv = (dataDir: string): Record<string, string> => ({
  TELEGRAM_BOT_TOKEN: STAND_TOKEN,
  DATA_DIR: dataDir,
  HOST: '127.0.0.1',
  PORT: '8080',
  UPDATE_CHECK: 'off',
})

/** A session of `userId` as the server's sign-in sets it, without a trip through the bot. */
export const standCookie = (auth: Pick<AuthRuntime, 'signingKey'>, userId: number): Promise<string> =>
  serializeSigned('session', `${userId}.${Date.now()}`, auth.signingKey(), { path: '/', httpOnly: true, sameSite: 'Lax', maxAge: SESSION_TTL_SEC })

/**
 * Replaces `dataDir` with the demo family: three members with linked Telegram, the reminders pointed at the manager's
 * chat. `dataDir` is deleted first: pass only a directory of the stand. The user ids follow STAND_MEMBERS.
 */
export function prepareStand(dataDir: string, schemaFile: string, now: Date): number[] {
  rmSync(dataDir, { recursive: true, force: true })
  mkdirSync(dataDir, { recursive: true })
  const db = openDatabase(join(dataDir, 'finance.sqlite'))
  try {
    initializeSchema(db, schemaFile)
    const today = isoDate(now)
    writeFamily(db.sqlite, buildFamily({ today }))
    db.sqlite.exec("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('auth_mode', 'telegram')")
    const third = STAND_MEMBERS[2].member
    db.sqlite.prepare('INSERT INTO members (name) VALUES (?)').run(third)
    db.sqlite.prepare('INSERT INTO users (member, can_edit, can_manage, created_at, updated_at) VALUES (?, 0, 0, ?, ?)')
      .run(third, `${today}T00:00:00.000Z`, `${today}T00:00:00.000Z`)
    for (const { member, telegramId } of STAND_MEMBERS) db.sqlite.prepare('UPDATE users SET telegram_id = ? WHERE member = ?').run(telegramId, member)
    db.sqlite.prepare('UPDATE reminder_settings SET chat_id = ?, chat_title = ? WHERE id = 1').run(STAND_MEMBERS[0].telegramId, STAND_MEMBERS[0].member)

    return STAND_MEMBERS.map(({ member }) => (db.sqlite.prepare('SELECT id FROM users WHERE member = ?').get(member) as { id: number }).id)
  } finally {
    db.close()
  }
}
