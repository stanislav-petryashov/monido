import type { SetStateAction } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Row } from '../../domain/api'
import { tableQuery } from './adminQuery'

/**
 * The rows of /api/admin/:table (the query ['admin', table]); loaded — the first load has finished,
 * successfully or not. setRows edits the cached rows for an optimistic write; `query` exposes read status and recovery.
 */
export function useAdminRows<R = Row>(table: string, enabled = true) {
  const queryClient = useQueryClient()
  const options = tableQuery<R>(table)
  const query = useQuery({ ...options, enabled })
  function setRows(update: SetStateAction<R[]>): void {
    queryClient.setQueryData(options.queryKey, old => {
      const rows = old?.rows ?? []
      return { columns: old?.columns ?? [], rows: typeof update === 'function' ? update(rows) : update }
    })
  }
  return { rows: query.data?.rows ?? [], loaded: !query.isPending, setRows, query }
}

/**
 * An optimistic edit of the cached rows around a write: the rows show `update` at once; when the write fails they go
 * back to what they were, unless the read after the failure already replaced them (a 404 or 409 brings the stored ones).
 */
export async function optimisticRows<R>(rows: R[], setRows: (update: SetStateAction<R[]>) => void, update: (rows: R[]) => R[], write: () => Promise<boolean>): Promise<boolean> {
  let shown: R[] | null = null
  setRows(update)
  // the cache stores a structurally shared copy of a changed list, so remember the copy, not what update returned
  setRows(current => (shown = current))
  const done = await write()
  if (!done) setRows(current => (current === shown ? rows : current))
  return done
}
