import type { ToastState } from '../../hooks/useToast'
import { cn } from '../../lib/cn'

/** A single, quiet confirmation line. Also announced to screen readers. */
export function Toast({ message }: { message: ToastState | null }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-10 z-50 flex justify-center px-4">
      {message && (
        <div
          key={message.id}
          className={cn(
            'rounded-md border border-line bg-raised px-3 py-1.5 text-sm text-fg shadow-[var(--ql-shadow)]',
            'animate-[toast-in_140ms_ease-out]',
          )}
        >
          {message.text}
        </div>
      )}
    </div>
  )
}
