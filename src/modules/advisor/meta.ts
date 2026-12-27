import type { ModuleMeta } from '../types'

export const advisorMeta: ModuleMeta = {
  key: 'advisor',
  // the family voting removed after 1.27.0: no code reads these, but the rows stay until a wipe. oauth_clients and oauth_tokens (migration 0020) are credentials,
  // not module data: emptied by a wipe, kept live by a restore
  tables: ['proposal_votes', 'proposal_messages', 'proposal_versions', 'proposals', 'advisor_settings'],
  // Claude's connector reaches Anthropic
  notInDemo: true,
}
