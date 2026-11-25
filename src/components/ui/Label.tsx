import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** GitHub-style pill label, e.g. a version or license tag. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center rounded-full border border-line px-2 text-xs font-medium leading-none text-muted',
        className,
      )}
    >
      {children}
    </span>
  )
}
