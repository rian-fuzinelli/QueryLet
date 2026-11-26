import { useCallback, useEffect, useRef, useState } from 'react'
import { useAccount } from '../account/useAccount'
import { createCollection, deleteCollection, listCollections, renameCollection } from '../api/client'
import type { ApiError, Collection } from '../api/types'

export const NAME_MAX = 80

/** A name is valid when it has 1 to 80 characters after trimming. */
export function isValidName(name: string): boolean {
  const trimmed = name.trim()
  return trimmed.length >= 1 && trimmed.length <= NAME_MAX
}

export function collectionErrorMessage(error: ApiError): string {
  if (error.network) return 'Could not reach the server. Try again.'
  if (error.status === 401) return 'Your session ended. Sign in to manage collections.'
  if (error.status === 404) return 'This collection no longer exists.'
  if (error.status === 429) return 'Too many attempts. Wait a minute.'
  if (error.code === 'version-conflict') return 'Reloaded. Try again.'
  return error.message
}

export type CollectionsStatus = 'loading' | 'ready' | 'failed'

/** The signed-in person's collections, with create, rename and delete. Loads once on mount. */
export function useCollections(onChanged?: () => void) {
  const { markSignedOut } = useAccount()
  const [collections, setCollections] = useState<Collection[]>([])
  const [status, setStatus] = useState<CollectionsStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const onChangedRef = useRef(onChanged)
  useEffect(() => {
    onChangedRef.current = onChanged
  }, [onChanged])

  const fail = useCallback(
    (e: ApiError) => {
      if (e.status === 401) markSignedOut()
      setError(collectionErrorMessage(e))
    },
    [markSignedOut],
  )

  const reload = useCallback(async (): Promise<boolean> => {
    const result = await listCollections()
    if (result.ok) {
      setCollections(result.data.items)
      setStatus('ready')
      return true
    }
    setStatus((s) => (s === 'loading' ? 'failed' : s))
    fail(result.error)
    return false
  }, [fail])

  useEffect(() => {
    let cancelled = false
    void listCollections().then((result) => {
      if (cancelled) return
      if (result.ok) {
        setCollections(result.data.items)
        setStatus('ready')
      } else {
        setStatus('failed')
        fail(result.error)
      }
    })
    return () => {
      cancelled = true
    }
  }, [fail])

  /** Runs a write; on success reloads nothing but patches state. Returns true when it worked. */
  async function run<T>(
    call: () => Promise<{ ok: true; data: T } | { ok: false; error: ApiError }>,
    apply: (data: T) => void,
  ): Promise<boolean> {
    setBusy(true)
    setError(null)
    const result = await call()
    let ok = false
    if (result.ok) {
      apply(result.data)
      onChangedRef.current?.()
      ok = true
    } else {
      fail(result.error)
      // Stale data: show what the server has now, keeping the message that asks to try again.
      if (result.error.code === 'version-conflict' || result.error.status === 404) {
        const message = collectionErrorMessage(result.error)
        if (await reload()) setError(message)
      }
    }
    setBusy(false)
    return ok
  }

  const create = (name: string) =>
    run(
      () => createCollection(name.trim()),
      (c) => setCollections((list) => [...list, c]),
    )

  const rename = (collection: Collection, name: string) =>
    run(
      () => renameCollection(collection.id, name.trim(), collection.version),
      (c) => setCollections((list) => list.map((x) => (x.id === c.id ? c : x))),
    )

  const remove = (collection: Collection) =>
    run(
      () => deleteCollection(collection.id),
      () => setCollections((list) => list.filter((x) => x.id !== collection.id)),
    )

  return { collections, status, error, busy, create, rename, remove, reload, clearError: () => setError(null) }
}
