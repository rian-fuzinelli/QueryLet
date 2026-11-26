import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { DialectIcon } from '../../components/ui/DialectIcon'
import { Button } from '../../components/ui/Button'
import { useAccount } from '../account/useAccount'
import { signInUrl } from '../api/client'
import type { Query, QuerySummary } from '../api/types'
import { DIALECTS } from '../sql-formatter/dialects'
import { trapKeys } from './focusTrap'
import type { SavedQueriesController, SavedQueriesFilter } from './useSavedQueries'

export interface SavedQueriesDrawerProps {
  /** The result of `useSavedQueries()`, kept by the caller so `openQuery` outlives the drawer. */
  controller: SavedQueriesController
  /** Called with the full query after the user opens one; the caller loads it into the editor. */
  onOpen: (query: Query) => void
  onClose: () => void
  filter?: SavedQueriesFilter
  onFilterChange?: (filter: SavedQueriesFilter) => void
  /** Changing it reloads the first page (after a share or move, say). */
  reloadKey?: number
  /** Rendered left (top on phones), for collections. */
  sidebar?: ReactNode
  /** Extra per-row actions, such as share and move. */
  rowActions?: (item: QuerySummary) => ReactNode
}

const NO_FILTER: SavedQueriesFilter = {}
const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

function shortDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date)
}

/** Side drawer "My queries". Full screen on phones. */
export function SavedQueriesDrawer({
  controller,
  onOpen,
  onClose,
  filter = NO_FILTER,
  onFilterChange,
  reloadKey = 0,
  sidebar,
  rowActions,
}: SavedQueriesDrawerProps) {
  const { status } = useAccount()
  const { items, nextCursor, loading, error, loadFirstPage, loadMore, remove, open } = controller
  const panel = useRef<HTMLElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const [confirming, setConfirming] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const collection = filter.collection
  const signedOut = status === 'signedOut'

  useEffect(() => {
    if (status === 'signedOut' || status === 'loading') return
    void loadFirstPage({ collection })
  }, [loadFirstPage, collection, reloadKey, status])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeButton.current?.focus()
    return () => previous?.focus?.()
  }, [])

  async function openItem(item: QuerySummary) {
    setRowError(null)
    setBusyId(item.id)
    const result = await open(item.id)
    setBusyId(null)
    if (result.ok) onOpen(result.query)
    else setRowError(result.message)
  }

  async function removeItem(item: QuerySummary) {
    setRowError(null)
    setBusyId(item.id)
    const result = await remove(item.id)
    setBusyId(null)
    setConfirming(null)
    if (!result.ok) setRowError(result.message)
  }

  const message = rowError ?? error

  return (
    <div className="fixed inset-0 z-50 bg-black/40" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => trapKeys(event, panel.current, onClose)}
        className="ql-pop-in absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-raised text-fg shadow-[var(--ql-shadow)] md:max-w-3xl"
      >
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 id={titleId} className="text-base font-semibold">
            My queries
          </h2>
          <button
            ref={closeButton}
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-md text-muted hover:bg-btn-hover hover:text-fg [&_svg]:size-4"
          >
            <X />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {sidebar && <div className="shrink-0 border-b border-line p-3 md:w-56 md:overflow-y-auto md:border-b-0 md:border-r">{sidebar}</div>}
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {signedOut ? (
              <div className="space-y-3 text-sm">
                <p>Sign in to see your saved queries.</p>
                <div className="flex gap-2">
                  <a href={signInUrl('google')} className="rounded-lg border border-line bg-btn px-3 py-2 hover:bg-btn-hover">
                    Continue with Google
                  </a>
                  <a href={signInUrl('github')} className="rounded-lg border border-line bg-btn px-3 py-2 hover:bg-btn-hover">
                    Continue with GitHub
                  </a>
                </div>
              </div>
            ) : (
              <>
                {onFilterChange && (
                  <div className="mb-3 flex gap-2" role="group" aria-label="Filter">
                    <Button size="sm" aria-pressed={collection === undefined} onClick={() => onFilterChange({})}>
                      All queries
                    </Button>
                    <Button size="sm" aria-pressed={collection === 'none'} onClick={() => onFilterChange({ collection: 'none' })}>
                      No collection
                    </Button>
                  </div>
                )}
                {message && (
                  <div role="alert" className="mb-3 flex items-center justify-between gap-2 text-sm text-danger">
                    <span>{message}</span>
                    {error && (
                      <Button size="sm" onClick={() => void (nextCursor && items.length > 0 ? loadMore() : loadFirstPage({ collection }))}>
                        Try again
                      </Button>
                    )}
                  </div>
                )}
                {!loading && !error && items.length === 0 && <p className="text-sm text-muted">No saved queries here yet.</p>}
                <ul className="space-y-1.5" aria-label="Saved queries">
                  {items.map((item) => (
                    <li key={item.id} className="rounded-lg border border-line bg-btn p-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void openItem(item)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1.5 py-1 text-left hover:bg-btn-hover"
                        >
                          <DialectIcon dialect={item.dialect} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{item.title}</span>
                            <span className="block text-xs text-muted">
                              {DIALECTS[item.dialect].shortLabel} · {shortDate(item.updatedAt)}
                            </span>
                          </span>
                          {item.hasActiveShare && (
                            <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-muted">Shared</span>
                          )}
                        </button>
                        {rowActions?.(item)}
                        {confirming !== item.id && (
                          <Button size="sm" onClick={() => setConfirming(item.id)} aria-label={`Delete ${item.title}`}>
                            Delete
                          </Button>
                        )}
                      </div>
                      {confirming === item.id && (
                        <div className="mt-2 flex items-center justify-end gap-2 text-sm">
                          <span className="mr-auto text-muted">Delete this query? This cannot be undone.</span>
                          <Button size="sm" onClick={() => setConfirming(null)}>
                            Cancel
                          </Button>
                          <Button size="sm" variant="primary" disabled={busyId === item.id} onClick={() => void removeItem(item)}>
                            Confirm delete
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {loading && (
                  <p role="status" className="mt-3 text-sm text-muted">
                    Loading...
                  </p>
                )}
                {nextCursor && !loading && (
                  <div className="mt-3 flex justify-center">
                    <Button onClick={() => void loadMore()}>Load more</Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}

export default SavedQueriesDrawer
