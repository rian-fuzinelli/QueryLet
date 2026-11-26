import { Link2, Share2 } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { BUTTON_VARIANTS } from '../../components/ui/buttonVariants'
import { useDismiss } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'
import { useShare } from './useShare'

export interface SharePanelProps {
  queryId: string
  hasActiveShare: boolean
  onChange?: (active: boolean) => void
}

/** Content of the share popover. Mount it only when open: it loads the active link on mount. */
export function SharePanel({ queryId, hasActiveShare, onChange }: SharePanelProps) {
  const { link, status, error, announcement, create, copyLink, stop } = useShare(queryId, hasActiveShare, onChange)
  const [confirming, setConfirming] = useState(false)
  const busy = status !== 'ready'

  return (
    <div className="space-y-3 text-sm text-fg">
      <p className="text-muted">Anyone with the link can read this query. They cannot edit it.</p>
      {status === 'loading' && <p className="text-muted">Loading link...</p>}
      {link && status !== 'loading' && (
        <>
          <label className="block font-medium">
            Share link
            <input
              readOnly
              value={link.url}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1.5 h-10 w-full rounded-lg border border-line bg-btn px-3 font-mono text-xs text-fg"
            />
          </label>
          {confirming ? (
            <div className="space-y-2">
              <p role="alert">Anyone with the link will lose access.</p>
              <div className="flex gap-2">
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => {
                    void stop().then(() => setConfirming(false))
                  }}
                >
                  Stop sharing
                </Button>
                <Button disabled={busy} onClick={() => setConfirming(false)}>
                  Keep sharing
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button variant="primary" disabled={busy} onClick={() => void copyLink()}>
                Copy link
              </Button>
              <Button disabled={busy} onClick={() => setConfirming(true)}>
                Stop sharing
              </Button>
            </div>
          )}
        </>
      )}
      {!link && status !== 'loading' && (
        <Button variant="primary" disabled={busy} onClick={() => void create()}>
          <Link2 className="size-4" />
          {status === 'busy' ? 'Creating link...' : 'Create link'}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <p role="status" className="min-h-5 text-muted">
        {announcement}
      </p>
    </div>
  )
}

export interface ShareButtonProps extends SharePanelProps {
  disabled?: boolean
  className?: string
}

/** The Share trigger with its popover. Shows a Shared state once the query has an active link. */
export function ShareButton({ queryId, hasActiveShare, onChange, disabled, className }: ShareButtonProps) {
  const [open, setOpen] = useState(false)
  // Local change of the flag; it stops applying once the parent passes a different value.
  const [local, setLocal] = useState({ from: hasActiveShare, value: hasActiveShare })
  const active = local.from === hasActiveShare ? local.value : hasActiveShare
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const titleId = useId()
  const close = useCallback(() => {
    setOpen(false)
    trigger.current?.focus()
  }, [])
  useDismiss(root, open, close)

  function changed(next: boolean) {
    setLocal({ from: hasActiveShare, value: next })
    onChange?.(next)
  }

  return (
    <div ref={root} className="relative inline-block">
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={active ? 'Share, currently shared' : 'Share'}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm [&_svg]:size-4',
          BUTTON_VARIANTS.default,
          className,
        )}
      >
        <Share2 />
        <span>{active ? 'Shared' : 'Share'}</span>
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}
          className="ql-pop-in absolute right-0 top-full z-30 mt-1.5 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-raised p-4 shadow-[var(--ql-shadow)]"
        >
          <h2 id={titleId} className="mb-2 text-sm font-semibold text-fg">
            Share this query
          </h2>
          <SharePanel queryId={queryId} hasActiveShare={active} onChange={changed} />
        </div>
      )}
    </div>
  )
}
