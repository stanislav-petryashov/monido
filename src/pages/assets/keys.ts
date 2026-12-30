import { accountKey } from '../../domain/accounts'
import type { HoldingChange } from '../../domain/assetChanges'

export const holdingKey = (h: Pick<HoldingChange, 'kind' | 'name' | 'member'>) => h.kind + accountKey(h.name, h.member)
/** The key of an owner's whole panel, beside the keys of holdings */
export const ownerKey = (owner: string) => `owner${JSON.stringify(owner)}`
