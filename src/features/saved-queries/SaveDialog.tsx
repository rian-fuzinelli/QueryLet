import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { Dialect, FormattingPreferences, Query } from '../api/types'
import { trapKeys } from './focusTrap'
import { saveCurrent, type SaveMode } from './saveQuery'

const MAX_TITLE = 120

export interface SaveDialogProps {
  sql: string
  dialect: Dialect
  preferences: FormattingPreferences
  /** The query currently open from the list, if any. */
  openQuery: Query | null
  onSaved: (query: Query) => void
  /** The user chose to reload the open query after a conflict. */
  onReload: (id: string) => void
  /** The API answered 401: the caller shows the sign-in invitation. */
  onUnauthorized: () => void
  onClose: () => void
}

/** Asks for a title and saves the editor contents (new, or an update of the open query). */
export function SaveDialog({ sql, dialect, preferences, openQuery, onSaved, onReload, onUnauthorized, onClose }: SaveDialogProps) {
  const [title, setTitle] = useState(openQuery?.title ?? '')
  const [mode, setMode] = useState<SaveMode>(openQuery ? 'update' : 'new')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<string[]>([])
  const [conflict, setConflict] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const errorId = useId()
  useEffect(() => input.current?.focus(), [])

  const trimmed = title.trim()
  const valid = trimmed.length > 0 && trimmed.length <= MAX_TITLE

  async function submit(chosen: SaveMode = mode) {
    if (!valid || busy) return
    setBusy(true)
    setError(null)
    setFieldErrors([])
    setConflict(false)
    const outcome = await saveCurrent({ openQuery, mode: chosen, title, sql, dialect, preferences })
    setBusy(false)
    if (outcome.ok) {
      onSaved(outcome.query)
      return
    }
    if (outcome.kind === 'unauthorized') {
      onUnauthorized()
      return
    }
    if (outcome.kind === 'conflict') setConflict(true)
    setError(outcome.message)
    setFieldErrors(outcome.fields?.title ?? [])
  }

  const dismiss = () => {
    if (!busy) onClose()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => trapKeys(event, panel.current, dismiss)}
        className="ql-pop-in w-full max-w-md rounded-2xl border border-line bg-raised p-5 text-fg shadow-[var(--ql-shadow)]"
      >
        <h2 id={titleId} className="text-base font-semibold">
          Save query
        </h2>
        <label className="mt-4 block text-sm font-medium">
          Title
          <input
            ref={input}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void submit()
              }
            }}
            autoComplete="off"
            aria-invalid={trimmed.length > MAX_TITLE || fieldErrors.length > 0}
            aria-describedby={errorId}
            className="mt-1.5 h-10 w-full rounded-lg border border-line bg-btn px-3 text-sm text-fg"
          />
        </label>
        <p id={errorId} className="mt-1 text-xs text-muted">
          {trimmed.length > MAX_TITLE ? `Use ${MAX_TITLE} characters or fewer.` : `${trimmed.length}/${MAX_TITLE}`}
          {fieldErrors.map((message) => (
            <span key={message} className="ml-2 text-danger">
              {message}
            </span>
          ))}
        </p>
        {openQuery && (
          <fieldset className="mt-3 space-y-1.5 text-sm" disabled={busy}>
            <legend className="sr-only">Where to save</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="save-mode" checked={mode === 'update'} onChange={() => setMode('update')} />
              Update
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="save-mode" checked={mode === 'new'} onChange={() => setMode('new')} />
              Save as new
            </label>
          </fieldset>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {conflict && openQuery ? (
            <>
              <Button
                onClick={() => {
                  onReload(openQuery.id)
                  onClose()
                }}
              >
                Reload
              </Button>
              <Button variant="primary" onClick={() => void submit('new')} disabled={!valid || busy}>
                Save as new
              </Button>
            </>
          ) : (
            <>
              <Button onClick={dismiss} disabled={busy}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void submit()} disabled={!valid || busy}>
                {busy ? 'Saving...' : 'Save'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
