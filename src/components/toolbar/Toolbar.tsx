import { ArrowLeftRight, Check, Copy, Database, Download, LoaderCircle, Play, Trash2, Undo2 } from 'lucide-react'
import { DIALECT_IDS, DIALECTS, type DialectId } from '../../features/sql-formatter/dialects'
import type { FormatPreferences } from '../../features/sql-formatter/preferences'
import { MOD_KEY } from '../../lib/platform'
import { cn } from '../../lib/cn'
import { PreferencesPopover } from '../settings/PreferencesPopover'
import { IconButton } from '../ui/Button'
import { TOOL_BUTTON } from '../ui/buttonVariants'
import { Kbd } from '../ui/Kbd'
import { Menu } from '../ui/Menu'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Tooltip } from '../ui/Tooltip'

export type MobilePane = 'input' | 'output'

const DIALECT_TINT: Record<DialectId, string> = {
  postgresql: 'text-[#4f7cc4]',
  tsql: 'text-[#d64b5f]',
}

interface ToolbarProps {
  formatting: boolean
  canFormat: boolean
  onFormat: () => void
  preferences: FormatPreferences
  onPreferencesChange: (patch: Partial<FormatPreferences>) => void
  canRestore: boolean
  onRestore: () => void
  canSwap: boolean
  onSwap: () => void
  hasOutput: boolean
  copied: boolean
  onCopy: () => void
  onDownload: () => void
  canClear: boolean
  clearArmed: boolean
  onClear: () => void
  isNarrow: boolean
  mobilePane: MobilePane
  onMobilePaneChange: (pane: MobilePane) => void
}

export function Toolbar(props: ToolbarProps) {
  const dialect = props.preferences.dialect
  return (
    <div role="toolbar" aria-label="Query actions" className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
      <Menu
        ariaLabel="SQL dialect"
        label={
          <>
            <Database className={DIALECT_TINT[dialect]} />
            <span className={cn(props.isNarrow && 'sr-only')}>{DIALECTS[dialect].label}</span>
          </>
        }
        items={DIALECT_IDS.map((id) => ({
          key: id,
          label: DIALECTS[id].label,
          icon: <Database className={DIALECT_TINT[id]} />,
          selected: id === dialect,
          onSelect: () => props.onPreferencesChange({ dialect: id }),
        }))}
      />
      <span className="mx-1.5 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
      <Tooltip label={<span className="inline-flex items-center gap-1">Format <Kbd>{MOD_KEY}</Kbd><Kbd>↵</Kbd></span>}>
        <button
          type="button"
          onClick={props.onFormat}
          disabled={!props.canFormat}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          className={cn(TOOL_BUTTON, 'min-w-[124px]')}
        >
          {props.formatting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Play className="text-accent" aria-hidden="true" />}
          {props.formatting ? 'Formatting' : 'Format SQL'}
        </button>
      </Tooltip>
      <PreferencesPopover preferences={props.preferences} onChange={props.onPreferencesChange} compact={props.isNarrow} />

      <div className="ml-auto flex items-center gap-2">
        {props.isNarrow ? (
          <SegmentedControl
            label="Visible panel"
            options={[
              { value: 'input', label: 'Input' },
              { value: 'output', label: 'Output' },
            ]}
            value={props.mobilePane}
            onChange={props.onMobilePaneChange}
          />
        ) : null}
        {props.isNarrow ? (
          <>
            <IconButton variant="default" label={props.copied ? 'Copied' : 'Copy formatted SQL'} icon={props.copied ? <Check className="text-success" /> : <Copy />} onClick={props.onCopy} disabled={!props.hasOutput} className="size-9 rounded-lg" />
            <IconButton
              variant="default"
              label={props.clearArmed ? 'Press again to clear' : 'Clear input'}
              icon={<Trash2 />}
              onClick={props.onClear}
              disabled={!props.canClear}
              tooltipAlign="end"
              className={cn('size-9 rounded-lg', props.clearArmed && 'bg-danger-soft text-danger')}
            />
          </>
        ) : (
          <>
            <IconButton label="Restore previous input" icon={<Undo2 />} onClick={props.onRestore} disabled={!props.canRestore} className="size-9 rounded-lg" />
            <IconButton label="Use output as input" icon={<ArrowLeftRight />} onClick={props.onSwap} disabled={!props.canSwap} className="size-9 rounded-lg" />
            <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
            <Tooltip label={<>Copy <span className="ml-1 text-faint">{MOD_KEY} ⇧ C</span></>}>
              <button type="button" onClick={props.onCopy} disabled={!props.hasOutput} className={TOOL_BUTTON}>
                {props.copied ? <Check className="ql-pop text-success" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {props.copied ? 'Copied' : 'Copy'}
              </button>
            </Tooltip>
            <button type="button" onClick={props.onDownload} disabled={!props.hasOutput} className={TOOL_BUTTON}>
              <Download aria-hidden="true" />
              Download
            </button>
            <Tooltip align="end" label={<>{props.clearArmed ? 'Press again to clear' : 'Clear input'} <span className="ml-1 text-faint">{MOD_KEY} ⇧ ⌫</span></>}>
              <button
                type="button"
                onClick={props.onClear}
                disabled={!props.canClear}
                className={cn(TOOL_BUTTON, props.clearArmed && 'border-danger/50 bg-danger-soft text-danger hover:bg-danger-soft')}
              >
                <Trash2 aria-hidden="true" />
                {props.clearArmed ? 'Confirm' : 'Clear'}
              </button>
            </Tooltip>
          </>
        )}
      </div>
    </div>
  )
}
