import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import {
  describeIndentation,
  type FormatPreferences,
  type Indentation,
  type KeywordCase,
  type LogicalOperatorPlacement,
} from '../../features/sql-formatter/preferences'
import { useDismiss } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'
import { SegmentedControl } from '../ui/SegmentedControl'

interface PreferencesPopoverProps {
  preferences: FormatPreferences
  onChange: (patch: Partial<FormatPreferences>) => void
  /** Render only the icon (narrow screens). */
  compact?: boolean
}

const KEYWORD_CASE = [
  { value: 'upper', label: 'UPPER', title: 'Uppercase' },
  { value: 'lower', label: 'lower', title: 'Lowercase' },
] as const satisfies ReadonlyArray<{ value: KeywordCase; label: string; title: string }>

const INDENTATION = [
  { value: '2', label: '2 spaces' },
  { value: '4', label: '4 spaces' },
  { value: 'tab', label: 'Tabs' },
] as const satisfies ReadonlyArray<{ value: Indentation; label: string }>

const BLANK_LINES = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
] as const

const LOGICAL = [
  { value: 'before', label: 'Line start', title: 'AND / OR at the start of a line' },
  { value: 'after', label: 'Line end', title: 'AND / OR at the end of a line' },
] as const satisfies ReadonlyArray<{ value: LogicalOperatorPlacement; label: string; title: string }>

export function PreferencesPopover({ preferences, onChange, compact = false }: PreferencesPopoverProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const close = useCallback(() => setOpen(false), [])
  useDismiss(rootRef, open, close)

  const summary = `${preferences.keywordCase === 'upper' ? 'UPPER' : 'lower'}, ${describeIndentation(preferences.indentation).toLowerCase()}`

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={compact ? 'Formatting preferences' : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex h-8 items-center gap-2 rounded-md border border-line bg-btn px-2.5 text-sm font-medium text-fg transition-colors duration-100 hover:border-line-strong hover:bg-btn-hover',
          open && 'border-line-strong bg-btn-hover',
        )}
      >
        <SlidersHorizontal className="size-[14px] text-muted" aria-hidden="true" />
        {!compact && (
          <>
            <span>Preferences</span>
            <span className="hidden font-normal text-muted lg:inline">{summary}</span>
            <ChevronDown className={cn('size-3.5 text-muted transition-transform duration-150', open && 'rotate-180')} aria-hidden="true" />
          </>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Formatting preferences"
          className="fixed inset-x-3 top-[96px] z-40 rounded-lg sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-1.5 sm:w-[300px] border border-line ql-pop-in bg-raised p-1 shadow-[var(--ql-shadow)]"
        >
          <Row label="Keyword case">
            <SegmentedControl
              label="Keyword case"
              options={KEYWORD_CASE}
              value={preferences.keywordCase}
              onChange={(keywordCase) => onChange({ keywordCase })}
            />
          </Row>
          <Row label="Indentation">
            <SegmentedControl
              label="Indentation"
              options={INDENTATION}
              value={preferences.indentation}
              onChange={(indentation) => onChange({ indentation })}
            />
          </Row>
          <Row label="Blank lines between statements">
            <SegmentedControl
              label="Blank lines between statements"
              options={BLANK_LINES}
              value={String(preferences.linesBetweenStatements) as '1' | '2'}
              onChange={(value) => onChange({ linesBetweenStatements: value === '2' ? 2 : 1 })}
            />
          </Row>
          <Row label="AND / OR placement">
            <SegmentedControl
              label="AND / OR placement"
              options={LOGICAL}
              value={preferences.logicalOperator}
              onChange={(logicalOperator) => onChange({ logicalOperator })}
            />
          </Row>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 hover:bg-hover">
            <span className="text-sm text-fg">Apply keyword case to data types</span>
            <input
              type="checkbox"
              checked={preferences.caseDataTypes}
              onChange={(event) => onChange({ caseDataTypes: event.target.checked })}
              className="size-3.5 accent-[var(--ql-accent)]"
            />
          </label>
          <p className="border-t border-line px-2.5 pb-1.5 pt-2 text-xs text-faint">Saved in this browser.</p>
        </div>
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-md px-2.5 py-2">
      <span className="text-xs text-muted" aria-hidden="true">
        {label}
      </span>
      {children}
    </div>
  )
}
