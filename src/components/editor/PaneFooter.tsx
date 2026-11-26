import { DIALECTS, type DialectId } from '../../features/sql-formatter/dialects'

/** A thin status bar at the bottom of a code pane, like an editor's. */
export function PaneFooter({ dialect }: { dialect: DialectId }) {
  return (
    <div className="flex h-7 shrink-0 items-center justify-end gap-4 border-t border-line bg-black/15 px-4 font-mono text-[11px] text-faint">
      <span>UTF-8</span>
      <span>{DIALECTS[dialect].label}</span>
    </div>
  )
}
