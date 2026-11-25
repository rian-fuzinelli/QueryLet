import { FileCode2 } from 'lucide-react'
import type { ReactNode } from 'react'

interface PanelHeaderProps {
  /** Accessible panel name, e.g. "Input". */
  title: string
  /** File-style name shown to the eye, e.g. "query.sql". */
  filename: string
  id: string
  /** Muted details after the filename, like a GitHub file header. */
  meta?: ReactNode
  children?: ReactNode
}

/** Styled after the header of a file on GitHub. */
export function PanelHeader({ title, filename, id, meta, children }: PanelHeaderProps) {
  return (
    <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-panel py-1.5 pl-3 pr-2">
      <div className="flex min-w-0 items-center gap-2">
        <FileCode2 className="size-4 shrink-0 text-muted" aria-hidden="true" />
        <h2 id={id} className="truncate font-mono text-[13px] font-semibold text-fg">
          <span className="sr-only">{title}: </span>
          {filename}
        </h2>
        {meta && <span className="hidden truncate text-xs text-muted sm:inline">{meta}</span>}
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-1.5">{children}</div>
    </div>
  )
}
