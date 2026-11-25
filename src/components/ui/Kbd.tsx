import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-panel px-1 font-mono text-[11px] leading-none text-muted shadow-[inset_0_-1px_0_var(--ql-border)]',
        className,
      )}
    >
      {children}
    </kbd>
  )
}
