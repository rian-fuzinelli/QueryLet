import { Check, CircleAlert, Copy, Download, TriangleAlert } from 'lucide-react'
import type { KeyBinding } from '@codemirror/view'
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

export function OutputPanel(props: OutputPanelProps) {
  const hasOutput = props.value !== ''
  const showError = props.status === 'error' && props.error !== null

  return (
    <section
      aria-labelledby="output-title"
      className={cn('flex min-h-0 min-w-0 flex-1 flex-col bg-panel', props.hidden && 'hidden')}
    >
      <PanelHeader title="Output" id="output-title">
        {props.status === 'stale' && hasOutput && (
          <button
            type="button"
            onClick={props.onFormat}
            className="mr-1 rounded px-1.5 text-xs text-warning hover:underline"
          >
            Input changed, format again
          </button>
        )}
        <IconButton
          label={props.copied ? 'Copied' : 'Copy formatted SQL'}
          hint={props.copied ? undefined : `${MOD_KEY} ⇧ C`}
          icon={props.copied ? <Check className="text-success" /> : <Copy />}
          onClick={props.onCopy}
          disabled={!hasOutput}
        />
        <IconButton
          label="Download as .sql"
          icon={<Download />}
          onClick={props.onDownload}
          disabled={!hasOutput}
          tooltipAlign="end"
        />
      </PanelHeader>

      {props.warning && hasOutput && props.status !== 'stale' && (
        <div role="status" className="flex shrink-0 items-start gap-2 border-b border-line bg-accent-soft px-4 py-2 text-xs text-fg">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" aria-hidden="true" />
          {props.warning}
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        {showError && props.error ? (
          <ErrorState error={props.error} onGoToError={props.onGoToError} />
        ) : hasOutput ? (
          <div className={cn('h-full transition-opacity duration-150', props.status === 'stale' && 'opacity-60')}>
            <SqlEditor label="Formatted SQL" value={props.value} dialect={props.dialect} readOnly shortcuts={props.shortcuts} />
          </div>
        ) : (
          <EmptyState status={props.status} onFormat={props.onFormat} />
        )}
      </div>
    </section>
  )
}

function EmptyState({ status, onFormat }: { status: FormatStatus; onFormat: () => void }) {
  const canFormat = status === 'unformatted' || status === 'stale'
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      {status === 'formatting' ? (
        <p className="text-[13px] text-muted">Formatting…</p>
      ) : (
        <>
          <p className="text-[13px] text-muted">
            {canFormat ? 'Ready to format.' : 'Formatted SQL appears here.'}
          </p>
          {canFormat ? (
            <Button variant="outline" size="sm" onClick={onFormat}>
              Format SQL <Kbd>{MOD_KEY}</Kbd>
              <Kbd>↵</Kbd>
            </Button>
          ) : (
            <p className="max-w-[34ch] text-xs text-faint">Paste a query into the input, or load one from Samples.</p>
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
    <div role="alert" className="m-4 rounded-md border border-danger/30 bg-danger-soft p-3.5">
      <div className="flex items-start gap-2.5">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 space-y-1.5">
          <p className="text-[13px] font-medium text-fg">This SQL couldn't be formatted</p>
          <p className="text-[13px] text-muted">{error.message}</p>
          <p className="text-xs text-faint">Your input has not been changed.</p>
          {error.line !== undefined && (
            <Button
              variant="outline"
              size="sm"
              className="mt-1"
              onClick={() => onGoToError(error.line ?? 1, error.column)}
            >
              Go to line {error.line}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
