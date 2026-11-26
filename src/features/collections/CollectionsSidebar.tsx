import { FolderPlus, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { cn } from '../../lib/cn'
import type { Collection } from '../api/types'
import { isValidName, NAME_MAX, useCollections } from './useCollections'

export type CollectionSelection = string | 'all' | 'none'

export interface CollectionsSidebarProps {
  selected: CollectionSelection
  onSelect: (selected: CollectionSelection) => void
  /** Called after a collection was created, renamed or deleted (the list may need a refresh). */
  onChanged?: () => void
  /** Called whenever the loaded collections change, so a sibling (the move menu) can use them. */
  onLoaded?: (collections: Collection[]) => void
}

const ENTRY =
  'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-fg hover:bg-hover focus-visible:bg-hover'
const ICON_BUTTON =
  'grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-btn-hover hover:text-fg [&_svg]:size-3.5'

function NameForm({
  label,
  initial,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  label: string
  initial: string
  submitLabel: string
  busy: boolean
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initial)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const tooLong = name.trim().length > NAME_MAX
  const valid = isValidName(name)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (valid && !busy) onSubmit(name)
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onCancel()
        }
      }}
      className="space-y-2 rounded-lg border border-line bg-btn p-2"
    >
      <label className="block text-xs font-medium text-muted">
        {label}
        <input
          ref={input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          aria-invalid={tooLong || undefined}
          className="mt-1 h-9 w-full rounded-md border border-line bg-raised px-2 text-sm text-fg"
        />
      </label>
      {tooLong && <p className="text-xs text-danger">Use {NAME_MAX} characters or fewer.</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={!valid || busy}>
          {submitLabel}
        </Button>
        <Button size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** Filter list of the saved queries: all, uncollected, and each collection with create, rename and delete. */
export function CollectionsSidebar({ selected, onSelect, onChanged, onLoaded }: CollectionsSidebarProps) {
  const { collections, status, error, busy, create, rename, remove, clearError } = useCollections(onChanged)
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const onLoadedRef = useRef(onLoaded)
  useEffect(() => {
    onLoadedRef.current = onLoaded
  }, [onLoaded])
  useEffect(() => {
    if (status === 'ready') onLoadedRef.current?.(collections)
  }, [collections, status])

  function entry(key: CollectionSelection, label: string, count?: number) {
    const current = selected === key
    return (
      <button
        type="button"
        aria-current={current ? 'true' : undefined}
        onClick={() => onSelect(key)}
        className={cn(ENTRY, current && 'bg-hover font-semibold')}
      >
        <span className="truncate">{label}</span>
        {count !== undefined && <span className="shrink-0 text-xs text-muted">{count}</span>}
      </button>
    )
  }

  return (
    <nav aria-label="Collections" className="space-y-1 text-fg">
      <ul className="space-y-0.5">
        <li>{entry('all', 'All queries')}</li>
        <li>{entry('none', 'No collection')}</li>
        {collections.map((c) => (
          <li key={c.id}>
            {renaming === c.id ? (
              <NameForm
                label={`New name for ${c.name}`}
                initial={c.name}
                submitLabel="Rename"
                busy={busy}
                onCancel={() => {
                  setRenaming(null)
                  clearError()
                }}
                onSubmit={(name) => {
                  void rename(c, name).then((ok) => {
                    if (ok) {
                      setRenaming(null)
                      setNotice('Renamed')
                    }
                  })
                }}
              />
            ) : deleting === c.id ? (
              <div className="space-y-2 rounded-lg border border-line bg-btn p-2 text-sm">
                <p>
                  Delete {c.name}? <span className="text-muted">Queries in this collection are kept.</span>
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      void remove(c).then((ok) => {
                        if (!ok) return
                        setDeleting(null)
                        setNotice('Deleted')
                        if (selected === c.id) onSelect('all')
                      })
                    }}
                  >
                    Delete collection
                  </Button>
                  <Button size="sm" disabled={busy} onClick={() => setDeleting(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="group flex items-center gap-1">
                <div className="min-w-0 flex-1">{entry(c.id, c.name, c.queryCount)}</div>
                <button
                  type="button"
                  aria-label={`Rename ${c.name}`}
                  className={ICON_BUTTON}
                  onClick={() => {
                    clearError()
                    setDeleting(null)
                    setRenaming(c.id)
                  }}
                >
                  <Pencil />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${c.name}`}
                  className={ICON_BUTTON}
                  onClick={() => {
                    clearError()
                    setRenaming(null)
                    setDeleting(c.id)
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {status === 'loading' && <p className="px-2.5 text-xs text-muted">Loading collections...</p>}
      {creating ? (
        <NameForm
          label="Collection name"
          initial=""
          submitLabel="Create collection"
          busy={busy}
          onCancel={() => {
            setCreating(false)
            clearError()
          }}
          onSubmit={(name) => {
            void create(name).then((ok) => {
              if (ok) {
                setCreating(false)
                setNotice('Collection created')
              }
            })
          }}
        />
      ) : (
        <Button
          size="sm"
          className="w-full"
          onClick={() => {
            clearError()
            setCreating(true)
          }}
        >
          <FolderPlus className="size-3.5" />
          New collection
        </Button>
      )}
      {error && (
        <p role="alert" className="px-1 text-xs text-danger">
          {error}
        </p>
      )}
      <p role="status" className="sr-only">
        {notice}
      </p>
    </nav>
  )
}
