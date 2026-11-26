import { useCallback, useRef, useState } from 'react'
import { deleteQuery, getQuery, listQueries } from '../api/client'
import type { ApiError, Query, QuerySummary } from '../api/types'
import { useAccount } from '../account/useAccount'

export interface SavedQueriesFilter {
  /** A collection id, or 'none' for queries without a collection. Omit for all. */
  collection?: string | 'none'
}

export type OpenResult = { ok: true; query: Query } | { ok: false; message: string }

export const SESSION_EXPIRED = 'Your session ended. Sign in again.'
const NETWORK = 'Could not reach the server. Your text is safe here.'

function describe(error: ApiError): string {
  if (error.network) return NETWORK
  if (error.status === 401) return SESSION_EXPIRED
  if (error.status === 429) return 'Too many attempts. Wait a minute.'
  return error.message
}

/** List state for "My queries" plus the query currently open from it. Keep it above the drawer so it survives closing. */
export function useSavedQueries() {
  const { markSignedOut } = useAccount()
  const [items, setItems] = useState<QuerySummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openQuery, setOpenQuery] = useState<Query | null>(null)
  const filterRef = useRef<SavedQueriesFilter>({})
  const cursorRef = useRef<string | null>(null)
  const generation = useRef(0)

  const fail = useCallback(
    (e: ApiError): string => {
      if (e.status === 401) markSignedOut()
      return describe(e)
    },
    [markSignedOut],
  )

  const loadFirstPage = useCallback(
    async (filter: SavedQueriesFilter = {}) => {
      const gen = ++generation.current
      filterRef.current = filter
      setLoading(true)
      setError(null)
      const result = await listQueries({ collection: filter.collection })
      if (gen !== generation.current) return
      setLoading(false)
      if (result.ok) {
        setItems(result.data.items)
        cursorRef.current = result.data.nextCursor
        setNextCursor(result.data.nextCursor)
      } else {
        setItems([])
        cursorRef.current = null
        setNextCursor(null)
        setError(fail(result.error))
      }
    },
    [fail],
  )

  const loadMore = useCallback(async () => {
    const cursor = cursorRef.current
    if (!cursor) return
    const gen = generation.current
    setLoading(true)
    setError(null)
    const result = await listQueries({ collection: filterRef.current.collection, cursor })
    if (gen !== generation.current) return
    setLoading(false)
    if (result.ok) {
      setItems((prev) => [...prev, ...result.data.items.filter((n) => !prev.some((p) => p.id === n.id))])
      cursorRef.current = result.data.nextCursor
      setNextCursor(result.data.nextCursor)
    } else {
      setError(fail(result.error))
    }
  }, [fail])

  const remove = useCallback(
    async (id: string): Promise<{ ok: true } | { ok: false; message: string }> => {
      const result = await deleteQuery(id)
      // A 404 means it is already gone, which is what the person wanted.
      if (result.ok || result.error.status === 404) {
        setItems((prev) => prev.filter((q) => q.id !== id))
        setOpenQuery((open) => (open?.id === id ? null : open))
        return { ok: true }
      }
      return { ok: false, message: fail(result.error) }
    },
    [fail],
  )

  /** Fetches the full query. On success it becomes `openQuery`. */
  const open = useCallback(
    async (id: string): Promise<OpenResult> => {
      const result = await getQuery(id)
      if (result.ok) {
        setOpenQuery(result.data)
        return { ok: true, query: result.data }
      }
      return { ok: false, message: fail(result.error) }
    },
    [fail],
  )

  const clearOpen = useCallback(() => setOpenQuery(null), [])

  return { items, nextCursor, loading, error, openQuery, setOpenQuery, clearOpen, loadFirstPage, loadMore, remove, open }
}

export type SavedQueriesController = ReturnType<typeof useSavedQueries>
