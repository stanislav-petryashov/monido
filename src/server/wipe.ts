// Delete all family data: Settings → Data → "Danger zone" (POST /api/wipe). The app opens afterwards as a fresh install
// that runs the first-run wizard again (the setup flag is cleared), still speaks the family language, keeps its currency, its Telegram link, the downloaded rates and the users (with the members they point to).
// The fictional users of "Load test data" go, unless the family made one its own (renamed it or gave it a sign-in).
// Claude stays connected: the advisor connector's OAuth clients and tokens stay, but those of a user removed here.
import { transaction, type SqliteDatabase } from './db'
import { readFamilySettings } from './familySettings'
import type { Actor } from './http'
import { CHANGE_LOG_INSERT } from './rows'
import { clearFamilyTables } from './tables'

/**
 * The tables a wipe leaves as they are: the migration bookkeeping, the family settings (language, currency; the setup flag is deleted from them, so the wizard runs again), the reminder
 * settings (the Telegram link), the unused settings row of the removed family voting (a fresh install has it too), the cache of downloaded market rates and the users with their rights
 * (the members they point to stay too), with what signs them in: identities and Claude's connections. The setup view leaves them out of its hasData too (setup.ts).
 */
export const WIPE_KEEP = ['schema_migrations', 'app_settings', 'reminder_settings', 'advisor_settings', 'fx_rates', 'users', 'family_telegram_groups', 'user_identities', 'oauth_clients', 'oauth_tokens'] as const

/**
 * Empties every table of `main` but WIPE_KEEP and SQLite's own, keeping the `currencies` row of the family currency (the
 * snapshot is drawn in it; its inflation flag is cleared, as the inflation figure goes with `parameters`), and journals the wipe (op 'wipe', table_name '*', row_id 0) — the journal it empties starts
 * again with that one entry, which cannot be reverted. One transaction: any failure leaves every table as it was.
 */
export async function wipeFamilyData(db: SqliteDatabase, actor: Actor, now: Date): Promise<void> {
  const { currency } = await readFamilySettings(db)
  const { sqlite } = db
  // from BEGIN to COMMIT nothing awaits: no other request on this connection gets inside the transaction
  transaction(sqlite, () => {
    // before the tables are emptied: the members of the users removed here go with the other unlinked members
    sqlite.exec(`DELETE FROM main.users WHERE telegram_id IS NULL AND email IS NULL AND id NOT IN (SELECT user_id FROM main.user_identities)
      AND EXISTS (SELECT 1 FROM json_each((SELECT value FROM main.app_settings WHERE key = 'test_users')) t WHERE t.value ->> 'id' = users.id AND t.value ->> 'member' = users.member)`)
    sqlite.exec("DELETE FROM main.app_settings WHERE key = 'test_users'")
    // 0: the family's own connection (the family password), which belongs to no user
    sqlite.exec('DELETE FROM main.oauth_tokens WHERE user_id <> 0 AND user_id NOT IN (SELECT id FROM main.users)')
    clearFamilyTables(sqlite, WIPE_KEEP, { keepCurrency: currency })
    // the wizard runs again on the empty install; the other family settings stay
    // the answers about payees name people and point at the deleted categories
    sqlite.exec("DELETE FROM main.app_settings WHERE key IN ('setup_state', 'statement_links')")
    sqlite.prepare(`${CHANGE_LOG_INSERT} VALUES (?, ?, ?, '*', 0, 'wipe', NULL, NULL, NULL)`).run(now.toISOString(), actor.name, actor.source)
  })
}
