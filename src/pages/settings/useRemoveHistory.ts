import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MonthCloseState } from '../../domain/api'
import { apiSend } from '../../lib/api'
import { fmtMonth } from '../../lib/formatters'
import { useConfirm } from '../../lib/notifyState'
import { monthCloseQuery, useSnapshotWrite } from '../admin/adminQuery'

/** Deletes every imported month after a confirmation; resolves to true once they are gone */
export function useRemoveHistory(): [remove: (imported: MonthCloseState['history']['imported']) => Promise<boolean>, removing: boolean] {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const write = useSnapshotWrite([monthCloseQuery.queryKey, ['admin', 'spending']])
  const [removing, setRemoving] = useState(false)
  async function remove(imported: MonthCloseState['history']['imported']) {
    if (!imported) return false
    const span = { first: fmtMonth(imported.first), last: fmtMonth(imported.last), accounts: imported.accounts.join(', ') }
    if (!await confirm({ title: t('data.history.removeTitle'), text: t('data.history.removeText', span), confirmLabel: t('data.history.remove'), tone: 'danger' })) return false
    setRemoving(true)
    const done = await write(() => apiSend('/api/month-close/history', 'DELETE'), t('data.history.removed'), t('data.history.removeFailed'))
    setRemoving(false)
    return done
  }
  return [remove, removing]
}
