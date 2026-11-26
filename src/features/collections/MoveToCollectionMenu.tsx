import { FolderInput } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useDismiss } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'
import { useAccount } from '../account/useAccount'
import { getQuery, setQueryCollection } from '../api/client'
import type { ApiError, Collection, Query } from '../api/types'
import { collectionErrorMessage } from './useCollections'

export interface MovableQuery {
  id: string
  collectionId: string | null
  version?: number
}

export interface MoveToCollectionMenuProps {
  query: MovableQuery
  collections: Collection[]
  /** Called with the updated query once the move is saved. */
  onMoved: (query: Query) => void
}

const ITEM =
  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-fg hover:bg-hover focus-visible:bg-hover'

function moveErrorMessage(error: ApiError): string {
  if (error.status === 404) {
    return error.code === 'collection-not-found' ? 'This collection no longer exists.' : 'This query no longer exists.'
  }
  if (error.code === 'version-conflict') return 'Someone changed this query. Try again.'
  return collectionErrorMessage(error)
}

/** Per-row control: choose the collection a saved query belongs to (or none). */
export function MoveToCollectionMenu({ query, collections, onMoved }: MoveToCollectionMenuProps) {
  const { markSignedOut } = useAccount()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const close = useCallback(() => {
    setOpen(false)
    trigger.current?.focus()
  }, [])
  useDismiss(root, open, close)

  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus()
  }, [open])

  async function move(target: string | null) {
    setOpen(false)
    if (target === query.collectionId) {
      trigger.current?.focus()
      return
    }
    setBusy(true)
    setFailed(false)
    setMessage('')
    let version = query.version
    let error: ApiError | undefined
    // The list gives no version: read it first. On a conflict, read once more and retry once.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (version === undefined) {
        const current = await getQuery(query.id)
        if (!current.ok) {
          error = current.error
          break
        }
        version = current.data.version
      }
      const result = await setQueryCollection(query.id, target, version)
      if (result.ok) {
        error = undefined
        setMessage('Moved')
        onMoved(result.data)
        break
      }
      error = result.error
      if (result.error.code !== 'version-conflict') break
      version = undefined
    }
    if (error) {
      if (error.status === 401) markSignedOut()
      setFailed(true)
      setMessage(moveErrorMessage(error))
    }
    setBusy(false)
    trigger.current?.focus()
  }

  function onMenuKey(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length
    items[next]?.focus()
  }

  const options: Array<{ id: string | null; name: string }> = [
    { id: null, name: 'No collection' },
    ...collections.map((c) => ({ id: c.id, name: c.name })),
  ]

  return (
    <div ref={root} className="relative inline-block">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Move to collection"
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
        className="grid size-7 place-items-center rounded-md text-muted hover:bg-btn-hover hover:text-fg disabled:opacity-50 [&_svg]:size-4"
      >
        <FolderInput />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Move to collection"
          onKeyDown={onMenuKey}
          className="ql-pop-in absolute right-0 top-full z-30 mt-1.5 max-h-64 w-56 overflow-auto rounded-xl border border-line bg-raised p-1.5 shadow-[var(--ql-shadow)]"
        >
          {options.map((option) => {
            const current = option.id === query.collectionId
            return (
              <button
                key={option.id ?? 'none'}
                type="button"
                role="menuitemradio"
                aria-checked={current}
                className={cn(ITEM, current && 'font-semibold')}
                onClick={() => void move(option.id)}
              >
                <span className="truncate">{option.name}</span>
              </button>
            )
          })}
        </div>
      )}
      <span role={failed ? 'alert' : 'status'} className={failed ? 'absolute right-0 top-full z-20 mt-1 w-56 rounded-lg border border-line bg-raised p-2 text-xs text-danger' : 'sr-only'}>
        {message}
      </span>
    </div>
  )
}
