import { Check, CircleAlert, CircleCheck, CircleDot, CircleX, Copy, Download, FileCode2, LoaderCircle, TriangleAlert } from 'lucide-react'
import type { KeyBinding } from '@codemirror/view'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { DialectId } from '../../features/sql-formatter/dialects'
import type { FormatError } from '../../features/sql-formatter/format'
import type { FormatStatus } from '../../hooks/useWorkspace'
import { cn } from '../../lib/cn'
import { MOD_KEY } from '../../lib/platform'
import { Button, IconButton } from '../ui/Button'
import { Kbd } from '../ui/Kbd'
import { PanelHeader } from './PanelHeader'
import { SqlEditor } from './SqlEditor'

interface OutputPanelProps {
  value: string
  dialect: DialectId
  status: FormatStatus
  error: FormatError | null
  warning: string | null
  copied: boolean
  onCopy: () => void
  onDownload: () => void
  onGoToError: (line: number, column?: number) => void
  onFormat: () => void
  shortcuts: KeyBinding[]
  hidden?: boolean
}

/** Status shown like a CI check next to the file name. */
const STATUS: Record<FormatStatus, { label: string; icon: ReactNode }> = {
  empty: { label: 'Waiting for input', icon: <CircleDot className="text-faint" /> },
  unformatted: { label: 'Not formatted yet', icon: <CircleDot className="text-faint" /> },
  formatting: { label: 'Formatting', icon: <LoaderCircle className="animate-spin text-warning" /> },
  formatted: { label: 'Formatted', icon: <CircleCheck className="text-success" /> },
  review: { label: 'Needs review', icon: <TriangleAlert className="text-warning" /> },
  stale: { label: 'Out of date', icon: <CircleDot className="text-warning" /> },
  error: { label: 'Could not format', icon: <CircleX className="text-danger" /> },
}

export function OutputPanel(props: OutputPanelProps) {
  const hasOutput = props.value !== ''
  const showError = props.status === 'error' && props.error !== null
  const lines = hasOutput ? props.value.split('\n').length : 0
  const status = STATUS[props.status]

  // Each new result gets a quick light pass so the change is visible.
  const [sweepKey, setSweepKey] = useState(0)
  const previousValue = useRef(props.value)
  useEffect(() => {
    if (props.value !== '' && props.value !== previousValue.current) setSweepKey((k) => k + 1)
    previousValue.current = props.value
  }, [props.value])

  return (
    <section
      aria-labelledby="output-title"
      className={cn(
        'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-line bg-bg',
        props.hidden && 'hidden',
      )}
    >
      <PanelHeader
        title="Output"
        filename="formatted.sql"
        id="output-title"
        meta={hasOutput && !showError ? `${lines} ${lines === 1 ? 'line' : 'lines'}` : undefined}
      >
        <span role="status" className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted [&_svg]:size-3.5">
          <span key={props.status} className="ql-pop inline-flex">
            {status.icon}
          </span>
          {props.status === 'stale' && hasOutput ? (
            <button type="button" onClick={props.onFormat} className="hover:text-accent hover:underline">
              Input changed, format again
            </button>
          ) : (
            <span className="hidden sm:inline">{status.label}</span>
          )}
        </span>
        <div className="flex items-center" role="group" aria-label="Output actions">
          <IconButton
            variant="default"
            className="rounded-r-none"
            label={props.copied ? 'Copied' : 'Copy formatted SQL'}
            hint={props.copied ? undefined : `${MOD_KEY} ⇧ C`}
            icon={props.copied ? <Check className="ql-pop text-success" /> : <Copy />}
            onClick={props.onCopy}
            disabled={!hasOutput}
          />
          <IconButton
            variant="default"
            className="-ml-px rounded-l-none"
            label="Download as .sql"
            icon={<Download />}
            onClick={props.onDownload}
            disabled={!hasOutput}
            tooltipAlign="end"
          />
        </div>
      </PanelHeader>

      {props.warning && hasOutput && props.status !== 'stale' && (
        <div role="status" className="flex shrink-0 items-start gap-2 border-b border-warning/40 bg-accent-soft px-4 py-2 text-xs text-fg">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" aria-hidden="true" />
          {props.warning}
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        {showError && props.error ? (
          <ErrorState error={props.error} onGoToError={props.onGoToError} />
        ) : hasOutput ? (
          <div className={cn('relative h-full overflow-hidden transition-opacity duration-150', props.status === 'stale' && 'opacity-60')}>
            <SqlEditor label="Formatted SQL" value={props.value} dialect={props.dialect} readOnly shortcuts={props.shortcuts} />
            {sweepKey > 0 && (
              <div key={sweepKey} aria-hidden="true" className="ql-sweep pointer-events-none absolute inset-x-0 top-0 h-full" />
            )}
          </div>
        ) : (
          <EmptyState status={props.status} onFormat={props.onFormat} />
        )}
      </div>
    </section>
  )
}

/** A GitHub-style blankslate. */
function EmptyState({ status, onFormat }: { status: FormatStatus; onFormat: () => void }) {
  const canFormat = status === 'unformatted' || status === 'stale'
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
      {status === 'formatting' ? (
        <p className="text-sm text-muted">Formatting…</p>
      ) : (
        <>
          <FileCode2 className="mb-1 size-6 text-faint" aria-hidden="true" />
          <p className="text-base font-semibold text-fg">
            {canFormat ? 'Ready when you are' : 'Nothing formatted yet'}
          </p>
          {canFormat ? (
            <Button variant="default" size="sm" className="mt-2" onClick={onFormat}>
              Format SQL
              <span className="flex gap-0.5">
                <Kbd>{MOD_KEY}</Kbd>
                <Kbd>↵</Kbd>
              </span>
            </Button>
          ) : (
            <p className="max-w-[36ch] text-sm text-muted">
              Paste a query into <span className="font-mono text-[13px] text-fg">query.sql</span>, or pick one from Samples.
            </p>
          )}
        </>
      )}
    </div>
  )
}

function ErrorState({
  error,
  onGoToError,
}: {
  error: FormatError
  onGoToError: (line: number, column?: number) => void
}) {
  return (
    <div role="alert" className="m-4 rounded-md border border-danger/40 bg-danger-soft p-4">
      <div className="flex items-start gap-2.5">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-semibold text-fg">This SQL couldn't be formatted</p>
          <p className="text-sm text-muted">{error.message}</p>
          <p className="text-xs text-faint">Your input has not been changed.</p>
          {error.line !== undefined && (
            <Button variant="default" size="sm" className="mt-1" onClick={() => onGoToError(error.line ?? 1, error.column)}>
              Go to line {error.line}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
