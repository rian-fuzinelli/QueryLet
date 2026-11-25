import { cn } from '../../lib/cn'

/** A stack of three discs: a database, in the brand violet. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <ellipse cx="12" cy="5.6" rx="8.5" ry="3.4" fill="var(--ql-accent)" />
      <path className="ql-logo-line" d="M3.5 9.4v1.6c0 1.9 3.8 3.4 8.5 3.4s8.5-1.5 8.5-3.4V9.4c-1.4 1.6-4.7 2.6-8.5 2.6S4.9 11 3.5 9.4Z" fill="var(--ql-accent)" opacity="0.8" />
      <path className="ql-logo-line" d="M3.5 14.6v1.9c0 1.9 3.8 3.4 8.5 3.4s8.5-1.5 8.5-3.4v-1.9c-1.4 1.6-4.7 2.6-8.5 2.6s-7.1-1-8.5-2.6Z" fill="var(--ql-accent)" opacity="0.6" />
    </svg>
  )
}

/** Mark plus the "QueryLet" wordmark. */
export function Wordmark({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' }) {
  return (
    <span className={cn('inline-flex items-center', size === 'md' ? 'gap-2.5' : 'gap-2', className)}>
      <LogoMark className={size === 'md' ? 'size-8' : 'size-6'} />
      <span className={cn('font-bold tracking-[-0.03em] text-fg', size === 'md' ? 'text-[22px]' : 'text-[17px]')}>QueryLet</span>
    </span>
  )
}

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}
