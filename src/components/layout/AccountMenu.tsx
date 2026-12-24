import { ChevronDown, LogIn, LogOut, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { consumeSignInFlag, type SignInFlag } from '../../features/account/signInFlag'
import { useAccount } from '../../features/account/useAccount'
import { deleteAccount, signInUrl } from '../../features/api/client'
import { useDismiss } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'
import { BUTTON_VARIANTS } from '../ui/buttonVariants'
import { Tooltip } from '../ui/Tooltip'
import { GitHubMark } from './Logo'

const UNAVAILABLE = 'Sign-in is unavailable right now'
const TRIGGER = `inline-flex h-10 max-w-48 items-center gap-2 rounded-xl px-3 text-sm [&_svg]:size-4 ${BUTTON_VARIANTS.default}`
const ITEM = 'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-fg hover:bg-hover focus-visible:bg-hover [&_svg]:size-4'

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.63h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.8z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.27a12 12 0 0 0 0 10.76l4-3.1z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  )
}

const NOTICES: Record<SignInFlag, string> = {
  cancelled: 'Sign-in was cancelled. You can keep formatting without an account.',
  failed: 'Sign-in failed. You can try again, or keep formatting without an account.',
}

/** Header control: sign in with a provider, or manage the signed-in account. */
export function AccountMenu() {
  const { status, account, signOut, markSignedOut } = useAccount()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState<SignInFlag | null>(() => consumeSignInFlag())
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(root, open, close)

  if (status === 'disabled') return null
  if (status === 'loading') return <span aria-hidden="true" className="inline-block h-10 w-28" />

  const noticeEl = notice && (
    <div
      role="status"
      className="ql-pop-in absolute right-0 top-full z-30 mt-1.5 flex w-72 items-start gap-2 rounded-xl border border-line bg-raised p-3 text-sm text-fg shadow-[var(--ql-shadow)]"
    >
      <span className="flex-1">{NOTICES[notice]}</span>
      <button
        type="button"
        aria-label="Dismiss notice"
        onClick={() => setNotice(null)}
        className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-btn-hover hover:text-fg [&_svg]:size-3.5"
      >
        <X />
      </button>
    </div>
  )

  if (status === 'unavailable') {
    return (
      <div className="relative">
        <Tooltip label={UNAVAILABLE} align="end">
          <button type="button" disabled title={UNAVAILABLE} aria-label={`Sign in. ${UNAVAILABLE}`} className={TRIGGER}>
            <LogIn />
            <span>Sign in</span>
          </button>
        </Tooltip>
        {noticeEl}
      </div>
    )
  }

  const signedIn = status === 'signedIn'
  const menuLabel = signedIn ? 'Account' : 'Sign in'

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={signedIn ? `Account menu for ${account?.displayName ?? 'you'}` : 'Sign in'}
        onClick={() => setOpen((o) => !o)}
        className={TRIGGER}
      >
        {!signedIn && <LogIn />}
        <span className="truncate">{signedIn ? (account?.displayName ?? 'Account') : 'Sign in'}</span>
        <ChevronDown className={cn('!size-3.5 shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={menuLabel}
          className="ql-pop-in absolute right-0 top-full z-30 mt-1.5 min-w-56 rounded-xl border border-line bg-raised p-1.5 shadow-[var(--ql-shadow)]"
        >
          {signedIn ? (
            <>
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  close()
                  void signOut()
                }}
              >
                <LogOut />
                <span className="whitespace-nowrap">Sign out</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  close()
                  setDeleting(true)
                }}
              >
                <Trash2 />
                <span className="whitespace-nowrap">Delete account</span>
              </button>
            </>
          ) : (
            <>
              <a role="menuitem" href={signInUrl('google')} className={ITEM}>
                <GoogleMark />
                <span className="whitespace-nowrap">Continue with Google</span>
              </a>
              <a role="menuitem" href={signInUrl('github')} className={ITEM}>
                <GitHubMark />
                <span className="whitespace-nowrap">Continue with GitHub</span>
              </a>
            </>
          )}
        </div>
      )}
      {noticeEl}
      {deleting && (
        <DeleteAccountDialog
          onClose={() => {
            setDeleting(false)
            trigger.current?.focus()
          }}
          onDeleted={() => {
            setDeleting(false)
            markSignedOut()
          }}
        />
      )}
    </div>
  )
}

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), a[href]'

function DeleteAccountDialog({ onClose, onDeleted }: { onClose: () => void; onDeleted: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const descId = useId()
  const dismiss = useCallback(() => {
    if (!busy) onClose()
  }, [busy, onClose])
  useDismiss(panel, true, dismiss)
  useEffect(() => input.current?.focus(), [])

  const confirmed = text === 'DELETE'

  async function submit() {
    if (!confirmed || busy) return
    setBusy(true)
    setError(null)
    const result = await deleteAccount(text)
    if (result.ok || result.error.status === 401) {
      onDeleted()
      return
    }
    setBusy(false)
    setError(result.error.network ? 'Could not reach the server. Nothing was deleted.' : result.error.message)
  }

  function trap(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab' || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onKeyDown={trap}
        className="ql-pop-in w-full max-w-md rounded-2xl border border-line bg-raised p-5 text-fg shadow-[var(--ql-shadow)]"
      >
        <h2 id={titleId} className="text-base font-semibold">
          Delete your account?
        </h2>
        <div id={descId} className="mt-2 space-y-2 text-sm text-muted">
          <p>This permanently deletes your account and everything in it:</p>
          <ul className="list-disc space-y-0.5 pl-5">
            <li>your saved queries</li>
            <li>your collections</li>
            <li>your share links, which will stop working</li>
          </ul>
          <p>This cannot be undone. Anything you are formatting in this tab stays here.</p>
        </div>
        <label className="mt-4 block text-sm font-medium">
          Type DELETE to confirm
          <input
            ref={input}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void submit()
              }
            }}
            autoComplete="off"
            spellCheck={false}
            className="mt-1.5 h-10 w-full rounded-lg border border-line bg-btn px-3 font-mono text-sm text-fg"
          />
        </label>
        {error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={dismiss} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} disabled={!confirmed || busy}>
            {busy ? 'Deleting...' : 'Delete account'}
          </Button>
        </div>
      </div>
    </div>
  )
}
