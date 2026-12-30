import { SHARED_MEMBER } from '../domain/names'
import { t } from '../i18n/client'

/** An owner as shown: a person by their name, joint property as the word for it in the current language */
export const ownerName = (member: string) => (member === SHARED_MEMBER ? t('common.sharedOwner') : member)
