import { createApp } from '../../../src/server/app'
import { createTestDb, testConfig } from '../../helpers/db'
import { authFor, fakeAuthRuntime } from '../../helpers/auth'
import { FAMILY_PASSWORD, familyCookie, userCookie } from '../../helpers/session'

const config = () => testConfig({ password: FAMILY_PASSWORD, TELEGRAM_BOT_TOKEN: 'secret' })
const get = async (path: string, db = createTestDb()) => {
  const auth = authFor(config())
  return createApp({ db, config: config(), auth }).request(path, { headers: { Cookie: await familyCookie(auth) } })
}

describe('reminders as a module', () => {
  it('answers on /api/reminders while on', async () => {
    const res = await get('/api/reminders')
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ configured: true, linked: false })
  })

})

describe('test message API', () => {
  it('logs a test delivery failure with the Telegram error code and omits its description', async () => {
    const db = createTestDb()
    db.sqlite.exec("INSERT OR REPLACE INTO reminder_settings (id, chat_id) VALUES (1, '42')")
    const auth = authFor(config())
    const app = createApp({ db, config: config(), auth })
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: false, description: 'private upstream text' }, { status: 401 })))
    const res = await app.request('/api/reminders/test-recipient', { method: 'POST', headers: { Cookie: await familyCookie(auth), 'Content-Type': 'application/json' }, body: JSON.stringify({ recipientId: 'legacy' }) })
    expect(res.status).toBe(502)
    expect(log).toHaveBeenCalledTimes(1)
    expect(JSON.parse(log.mock.calls[0][0]).attributes).toMatchObject({
      'error.type': 'telegram.bad_token', 'monido.operation': 'reminders', 'http.response.status_code': 502,
      'monido.request.id': res.headers.get('X-Request-Id'),
    })
    expect(log.mock.calls[0][0]).not.toContain('private upstream text')
  })
})

describe('reminders settings need manage', () => {
  it('an editor is refused the writes but reads', async () => {
    const db = createTestDb()
    const add = (member: string, telegramId: string, manage: number) => Number(db.sqlite.prepare("INSERT INTO users (member, telegram_id, can_manage, created_at, updated_at) VALUES (?, ?, ?, '2020-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z')").run(member, telegramId, manage).lastInsertRowid)
    const ids = { boss: add('Boss', '1', 1), editor: add('Editor', '2', 0) }
    const telegram = testConfig({ mode: 'telegram', TELEGRAM_BOT_TOKEN: 'secret' })
    const auth = authFor(telegram)
    const app = createApp({ db, config: telegram, auth })
    const as = async (who: keyof typeof ids, method: string) => app.request('/api/reminders', { method, headers: { Cookie: await userCookie(auth, ids[who]), 'Content-Type': 'application/json' }, ...(method === 'GET' ? {} : { body: '{}' }) })
    expect((await as('editor', 'GET')).status).toBe(200)
    const put = await as('editor', 'PUT')
    expect(put.status).toBe(403)
    expect(await put.json()).toEqual({ error: { code: 'no_right_manage' } })
    expect((await as('boss', 'PUT')).status).not.toBe(403)
  })
})

describe('the module env follows the runtime', () => {
  it('configured follows the env built from auth.botToken()', async () => {
    const auth = fakeAuthRuntime({ mode: 'password', botToken: null, password: FAMILY_PASSWORD })
    const app = createApp({ db: createTestDb(), config: testConfig({ password: FAMILY_PASSWORD }), auth })
    const configured = async () => ((await (await app.request('/api/reminders', { headers: { Cookie: await familyCookie(auth) } })).json()) as { configured: boolean }).configured
    expect(await configured()).toBe(false)
    auth.set({ botToken: '1:x' })
    expect(await configured()).toBe(true)
    auth.set({ botToken: null })
    expect(await configured()).toBe(false)
  })
})
