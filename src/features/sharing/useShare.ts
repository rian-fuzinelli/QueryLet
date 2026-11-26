import { useCallback, useEffect, useRef, useState } from 'react'
import { useAccount } from '../account/useAccount'
import { createShare, getShare, revokeShare } from '../api/client'
import type { ApiError, ShareLink } from '../api/types'
import { copyText } from '../../lib/clipboard'

export type ShareStatus = 'loading' | 'ready' | 'busy'

/** One message per failure class; the API's own text only for the cases it explains well. */
export function shareErrorMessage(error: ApiError): string {
  if (error.network) return 'Could not reach the server. Try again.'
  if (error.status === 401) return 'Your session ended. Sign in to share this query.'
  if (error.status === 404) return 'This query no longer exists.'
  if (error.status === 429) return 'Too many attempts. Wait a minute.'
  return error.message
}

/** State and actions of the share panel of one saved query. Calls the API only on user action or when opened. */
export function useShare(queryId: string, hasActiveShare: boolean, onChange?: (active: boolean) => void) {
  const { markSignedOut } = useAccount()
  const [link, setLink] = useState<ShareLink | null>(null)
  const [status, setStatus] = useState<ShareStatus>(hasActiveShare ? 'loading' : 'ready')
  const [error, setError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const fail = useCallback(
    (e: ApiError) => {
      if (e.status === 401) markSignedOut()
      setError(shareErrorMessage(e))
    },
    [markSignedOut],
  )

  // Only the state at mount decides whether to load: later changes come from this hook's own actions.
  const initiallyShared = useRef(hasActiveShare)
  useEffect(() => {
    if (!initiallyShared.current) return
    let cancelled = false
    void getShare(queryId).then((result) => {
      if (cancelled) return
      if (result.ok) setLink(result.data)
      else if (result.error.code === 'share-not-found') onChangeRef.current?.(false)
      else fail(result.error)
      setStatus('ready')
    })
    return () => {
      cancelled = true
    }
  }, [queryId, fail])

  const copy = useCallback(async (url: string) => {
    const ok = await copyText(url)
    setAnnouncement(ok ? 'Link copied' : 'Could not copy. Select the link and copy it.')
  }, [])

  const create = useCallback(async () => {
    setStatus('busy')
    setError(null)
    setAnnouncement('')
    const result = await createShare(queryId)
    if (result.ok) {
      setLink(result.data)
      onChangeRef.current?.(true)
      await copy(result.data.url)
    } else fail(result.error)
    setStatus('ready')
  }, [queryId, copy, fail])

  const copyLink = useCallback(async () => {
    if (link) await copy(link.url)
  }, [link, copy])

  const stop = useCallback(async () => {
    setStatus('busy')
    setError(null)
    setAnnouncement('')
    const result = await revokeShare(queryId)
    if (result.ok) {
      setLink(null)
      onChangeRef.current?.(false)
      setAnnouncement('Sharing stopped')
    } else fail(result.error)
    setStatus('ready')
    return result.ok
  }, [queryId, fail])

  return { link, status, error, announcement, create, copyLink, stop }
}
