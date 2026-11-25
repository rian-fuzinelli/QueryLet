import { DIALECTS, type DialectId } from '../../features/sql-formatter/dialects'
import type { QueryStatistics } from '../../features/query-statistics/statistics'
import type { FormatStatus } from '../../hooks/useWorkspace'
import { cn } from '../../lib/cn'

interface StatusBarProps {
  dialect: DialectId
  statistics: QueryStatistics
  status: FormatStatus
}

const STATUS: Record<FormatStatus, { label: string; tone: string }> = {
  empty: { label: 'Waiting for input', tone: 'bg-faint' },
  unformatted: { label: 'Not formatted yet', tone: 'bg-faint' },
  formatting: { label: 'Formatting', tone: 'bg-accent animate-pulse' },
  formatted: { label: 'Formatted', tone: 'bg-success' },
  review: { label: 'Formatted, needs review', tone: 'bg-warning' },
  stale: { label: 'Input changed since formatting', tone: 'bg-warning' },
  error: { label: 'Could not format', tone: 'bg-danger' },
}

const number = new Intl.NumberFormat('en-US')

export function StatusBar({ dialect, statistics, status }: StatusBarProps) {
  const { label, tone } = STATUS[status]
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 overflow-hidden border-t border-line px-3 text-xs text-muted tabular-nums sm:px-4">
      <span className="truncate text-fg/80">
        <span className="sm:hidden">{DIALECTS[dialect].shortLabel}</span>
        <span className="hidden sm:inline">{DIALECTS[dialect].label}</span>
      </span>
      <Divider />
      <span>{number.format(statistics.lines)} {statistics.lines === 1 ? 'line' : 'lines'}</span>
      <span className="hidden sm:inline">{number.format(statistics.characters)} chars</span>
      <span
        className="hidden sm:inline"
        title="Counted by semicolons and GO separators"
      >
        {number.format(statistics.statements)} {statistics.statements === 1 ? 'statement' : 'statements'}
      </span>
      <span role="status" className="ml-auto flex shrink-0 items-center gap-1.5">
        <span className={cn('size-1.5 rounded-full', tone)} aria-hidden="true" />
        {label}
      </span>
    </footer>
  )
}

function Divider() {
  return <span className="h-3 w-px bg-line" aria-hidden="true" />
}
