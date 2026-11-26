import type { ReactNode } from 'react'

interface PanelHeaderProps {
  title: string
  id: string
  /** Muted details after the title. */
  meta?: ReactNode
  children?: ReactNode
}

/** The top of a dark code pane: a plain title, details, and pane actions. */
export function PanelHeader({ title, id, meta, children }: PanelHeaderProps) {
  return (
    <div className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-black/10 py-2 pl-5 pr-3">
      <div className="flex min-w-0 items-baseline gap-3">
        <h2 id={id} className="truncate text-base font-semibold tracking-[-0.01em] text-fg">
          {title}
        </h2>
        {meta && <span className="hidden truncate text-xs text-muted sm:inline">{meta}</span>}
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-1.5">{children}</div>
    </div>
  )
}
