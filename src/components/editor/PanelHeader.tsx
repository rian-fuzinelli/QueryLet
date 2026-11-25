import type { ReactNode } from 'react'

export function PanelHeader({ title, id, children }: { title: string; id: string; children?: ReactNode }) {
  return (
    <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line pl-4 pr-2">
      <h2 id={id} className="text-[13px] font-medium text-fg">
        {title}
      </h2>
      <div className="ml-auto flex min-w-0 items-center gap-1">{children}</div>
    </div>
  )
}
