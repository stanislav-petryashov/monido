import { ownerName } from '../../lib/ownerName'
import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { EntryTable } from './ui/EntryTable'

interface CloseOwnerGroupProps {
  member: string
  members: string[]
  flows: boolean
  children: ReactNode
}

/** One member's accounts inside the card of Close month: the avatar and the name, then a row per account */
export function CloseOwnerGroup({ member, members, flows, children }: CloseOwnerGroupProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const name = ownerName(member) || t('pages.netWorth.noMember')
  return (
    <section className="close-owner" aria-labelledby={headingId}>
      <div className="close-owner__head">
        <OwnerAvatar member={member} members={members} name={name} />
        <h3 id={headingId} className="close-owner__name">{name}</h3>
      </div>
      <EntryTable label={name} className={flows ? 'close-table close-table--owners' : 'close-table close-table--owners close-table--balances'}>
        <thead><tr>
          <th>{t('data.close.account')}</th>
          <th>{t('data.field.balance')}</th>
          {flows && <th>{t('data.close.operations')}</th>}
          <th className="td-actions"><span className="sr-only">{t('data.common.actions')}</span></th>
        </tr></thead>
        <tbody>{children}</tbody>
      </EntryTable>
    </section>
  )
}
