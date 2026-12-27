// The server side of the Advisor module: /api/advisor/tools (the list) and /api/advisor/tools/:name (a call); the consent
// API of Claude's connector (/api/advisor/oauth/requests/:id) and its connections (/api/advisor/connector); outside /api/,
// the OAuth endpoints come from oauth/routes.ts and the MCP endpoint from mcp.ts.
import type { Hono } from 'hono'
import type { ConnectorView, ConsentRequest } from '../../domain/api'
import type { AuthRuntime } from '../../server/authSettings'
import type { AppConfig } from '../../server/config'
import type { Database } from '../../server/db'
import { errorJson, guard, InputError, readJson, type Actor } from '../../server/http'
import { errorType, logEvent } from '../../server/log'
import { isPersonal } from '../../server/signIn'
import { findUser } from '../../server/users'
import type { ServerModule } from '../server'
import { connectorStatus } from './connector'
import { handleMcp } from './mcp'
import { answerConsent, connectorOf, consentRequest, oauthRoutes, startedHere, type Connector } from './oauth/routes'
import { FAMILY_USER_ID, familyMarker, identityKey, listConnections, revokePersonTokens, revokeUser } from './oauth/store'
import { callTool } from './tools/registry'

const CALL = /^\/api\/advisor\/tools\/([^/]+)$/
const REQUEST = /^\/api\/advisor\/oauth\/requests\/([^/]+)$/
const CONNECTOR = '/api/advisor/connector'
const MINE = '/api/advisor/connector/mine'

/** The tool's name from the path; a broken percent escape is no tool. */
function nameOf(segment: string): string {
  try { return decodeURIComponent(segment) } catch { return segment }
}

/** The tool's input: the JSON body, `{}` when there is none. */
async function inputOf(request: Request): Promise<unknown> {
  if (request.body === null) return {}
  return readJson(request)
}

/** The connector createApp built for this database, and its status from that app's config. */
function connectorView(db: Database, auth: AuthRuntime): { connector: Connector; status: Omit<ConnectorView, 'connected'> } {
  const connector = connectorOf(db)
  // createApp builds the advisor's routes for every app: without them this is a programming error
  if (!connector) throw new Error('the advisor routes are not mounted on this database')
  return { connector, status: connectorStatus(connector.config, auth) }
}

/**
 * Who has a live connection in the sign-in that is on: with personal accounts the members whose account (Telegram, or the
 * provider binding) is still the one the connection was approved through, by member name, `you` marking the actor; with the
 * family password the family's one entry (member null); otherwise none.
 */
async function connections(db: Database, auth: AuthRuntime, actor: Actor, now: Date): Promise<ConnectorView['connected']> {
  const mode = auth.mode()
  if (mode === 'password') {
    const [family] = await listConnections(db, now, { kind: 'family', marker: familyMarker(auth.generation()) })
    return family ? [{ member: null, you: true, clients: family.clients, lastIssuedAt: family.lastIssuedAt }] : []
  }
  if (!isPersonal(mode)) return []
  const live = new Map((await listConnections(db, now, { kind: 'person' })).map(c => [c.userId, c]))
  const { results } = await db.prepare('SELECT id, member FROM users ORDER BY member').all<{ id: number; member: string }>()
  return results.flatMap(u => {
    const c = live.get(Number(u.id))
    return c ? [{ member: u.member, you: Number(u.id) === actor.userId, clients: c.clients, lastIssuedAt: c.lastIssuedAt }] : []
  })
}

/**
 * The consent API: a request started in this browser, answered by the signed-in person; 404 `advisor.connector_unavailable`
 * when the connector is not available, 403 `advisor.request_elsewhere` from another browser.
 */
async function consent(request: Request, db: Database, auth: AuthRuntime, actor: Actor, id: string): Promise<ConsentRequest | { redirect: string } | Response> {
  const { connector, status } = connectorView(db, auth)
  // with personal accounts a person answers; with the family password the family's session (the actor with no user)
  const family = auth.mode() === 'password'
  if (!status.available || (actor.userId === null) !== family) throw new InputError('advisor.connector_unavailable', 404)
  // only the browser that started the authorization may see or answer it; checked before the request is looked up
  if (!startedHere(request, id)) throw new InputError('advisor.request_elsewhere', 403)
  if (request.method === 'GET') {
    const view = consentRequest(connector, id, family ? null : actor.name)
    if (!view) throw new InputError('advisor.request_expired', 404)
    return view
  }
  if (request.method !== 'POST') return errorJson('method_not_allowed', 405)
  // the sign-in this session belongs to: a password change or a switch while the answer is read refuses it
  const generation = auth.generation()
  const mode = auth.mode()
  const body = await readJson(request) as { approve?: unknown } | null
  if (auth.generation() !== generation || auth.mode() !== mode) throw new InputError('advisor.request_expired', 404)
  if (typeof body?.approve !== 'boolean') throw new InputError('invalid_param', 400, { param: 'approve' })
  const grant = family
    ? { userId: FAMILY_USER_ID, telegramId: familyMarker(generation), generation }
    : await personGrant(db, auth, actor, generation)
  const redirect = answerConsent(connector, id, grant, body.approve)
  if (redirect === null) throw new InputError('advisor.request_expired', 404)
  return { redirect }
}

/**
 * A person's grant: the tokens are bound to the account they signed in with, their Telegram or their provider binding
 * (linking another one ends them). `telegramId` carries either key.
 */
async function personGrant(db: Database, auth: AuthRuntime, actor: Actor, generation: number): Promise<{ userId: number; telegramId: string; generation: number }> {
  const user = actor.userId === null ? null : await findUser(db, { id: actor.userId })
  const link = auth.signInLink()
  const key = !user || link === null ? null
    : link.method === 'telegram' ? user.telegramId
      : user.identity?.issuer === link.issuer ? identityKey(user.identity.id) : null
  if (!key || actor.userId === null) throw new InputError('unauthorized', 401)
  return { userId: actor.userId, telegramId: key, generation }
}

/**
 * A switch of the sign-in ends every person's connection, like the sessions: a new generation with a personal mode on one
 * side (setMode, the shared password back from Telegram or the provider, reset-password heard through SIGHUP). A password
 * change inside the same personal mode (the fallback password) keeps them; the family's tokens end by the generation alone;
 * a fallback flip changes none.
 */
function endPersonConnectionsOnSwitch(db: Database, auth: AuthRuntime): void {
  // the fallback runs on the password but the stored mode is personal: a password change there is no switch
  let last = { generation: auth.generation(), mode: auth.storedMode() }
  auth.onChange(() => {
    const next = { generation: auth.generation(), mode: auth.storedMode() }
    const switched = next.generation !== last.generation && !(last.mode === next.mode && isPersonal(next.mode))
    last = next
    if (switched) revokePersonTokens(db, new Date()).catch(err => logEvent('ERROR', 'monido.advisor.token_revocation_failed', 'Token revocation failed', { 'error.type': errorType(err) }))
  })
}

/** The paths outside /api/: the OAuth endpoints and /mcp, all behind createApp's gate. */
function routes(ctx: { db: Database; config: AppConfig; auth: AuthRuntime; download: boolean }): Hono {
  const app = oauthRoutes(ctx)
  endPersonConnectionsOnSwitch(ctx.db, ctx.auth)
  app.all('/mcp', c => handleMcp(c.req.raw, { ...ctx, now: new Date() }))
  return app
}

export const advisorServer: ServerModule = {
  key: 'advisor',
  routes,
  async api(request, { db, auth, url, actor, download }) {
    const path = url.pathname
    const call = path.match(CALL)
    const pending = path.match(REQUEST)
    const method = request.method
    if (path !== CONNECTOR && path !== MINE && !call && !pending) return null
    return guard(request, { tag: 'advisor' }, async () => {
      if (call && method === 'POST') {
        return { result: await callTool(nameOf(call[1]), { db, actor, download, now: new Date() }, await inputOf(request)) }
      }
      if (pending) return consent(request, db, auth, actor, nameOf(pending[1]))
      if (path === CONNECTOR && method === 'GET') {
        return { ...connectorView(db, auth).status, connected: await connections(db, auth, actor, new Date()) } satisfies ConnectorView
      }
      if (path === MINE && method === 'DELETE') {
        const { status } = connectorView(db, auth)
        const now = new Date()
        if (actor.userId !== null) await revokeUser(db, actor.userId, now)
        // the family's connection: any session of the family password ends it (anyone with the password may connect again)
        else if (auth.mode() === 'password') await revokeUser(db, FAMILY_USER_ID, now)
        return { ...status, connected: await connections(db, auth, actor, now) } satisfies ConnectorView
      }
      return errorJson('method_not_allowed', 405)
    })
  },
}
