import { Save } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { TOOLBAR_BUTTON } from '../../components/ui/buttonVariants'
import { useAccount } from '../account/useAccount'
import { signInUrl } from '../api/client'
import type { Dialect, FormattingPreferences, Query } from '../api/types'
import { trapKeys } from './focusTrap'
import { SaveDialog } from './SaveDialog'

export interface SaveButtonProps {
  sql: string
  dialect: Dialect
  preferences: FormattingPreferences
  openQuery: Query | null
  onSaved: (query: Query) => void
  onReload: (id: string) => void
  className?: string
}

/** Toolbar "Save" button. Signed out, it shows a sign-in invitation and never touches the text. */
export function SaveButton({ sql, dialect, preferences, openQuery, onSaved, onReload, className }: SaveButtonProps) {
  const { status, markSignedOut } = useAccount()
  const [dialog, setDialog] = useState<'save' | 'invite' | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const empty = sql.trim().length === 0

  if (status === 'disabled' || status === 'loading' || status === 'unavailable') return null

  const close = () => {
    setDialog(null)
    trigger.current?.focus()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={empty}
        title={empty ? 'Add some SQL to save' : undefined}
        onClick={() => setDialog(status === 'signedIn' ? 'save' : 'invite')}
        className={className ?? TOOLBAR_BUTTON}
      >
        <Save />
        <span>Save</span>
      </button>
      {dialog === 'save' && status === 'signedIn' && (
        <SaveDialog
          sql={sql}
          dialect={dialect}
          preferences={preferences}
          openQuery={openQuery}
          onSaved={(query) => {
            setDialog(null)
            onSaved(query)
          }}
          onReload={onReload}
          onUnauthorized={() => {
            markSignedOut()
            setDialog('invite')
          }}
          onClose={close}
        />
      )}
      {(dialog === 'invite' || (dialog === 'save' && status === 'signedOut')) && <SignInInvitation onClose={close} />}
    </>
  )
}

function SignInInvitation({ onClose }: { onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLAnchorElement>(null)
  const titleId = useId()
  useEffect(() => first.current?.focus(), [])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => trapKeys(event, panel.current, onClose)}
        className="ql-pop-in w-full max-w-sm rounded-2xl border border-line bg-raised p-5 text-fg shadow-[var(--ql-shadow)]"
      >
        <h2 id={titleId} className="text-base font-semibold">
          Sign in to save your queries
        </h2>
        <p className="mt-2 text-sm text-muted">Your text stays here. Nothing is lost.</p>
        <div className="mt-4 flex flex-col gap-2 text-sm">
          <a ref={first} href={signInUrl('google')} className="rounded-lg border border-line bg-btn px-3 py-2 hover:bg-btn-hover">
            Continue with Google
          </a>
          <a href={signInUrl('github')} className="rounded-lg border border-line bg-btn px-3 py-2 hover:bg-btn-hover">
            Continue with GitHub
          </a>
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  )
}
