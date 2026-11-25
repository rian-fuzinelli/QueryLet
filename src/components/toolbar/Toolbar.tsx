import { ArrowLeftRight, LoaderCircle, Undo2 } from 'lucide-react'
import type { FormatPreferences } from '../../features/sql-formatter/preferences'
import { MOD_KEY } from '../../lib/platform'
import { cn } from '../../lib/cn'
import { PreferencesPopover } from '../settings/PreferencesPopover'
import { Button, IconButton } from '../ui/Button'
import { Kbd } from '../ui/Kbd'
import { SegmentedControl } from '../ui/SegmentedControl'

export type MobilePane = 'input' | 'output'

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
  isNarrow: boolean
  mobilePane: MobilePane
  onMobilePaneChange: (pane: MobilePane) => void
}

export function Toolbar(props: ToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Query actions"
      className="flex h-14 shrink-0 items-center gap-2 px-3 sm:px-4"
    >
      <Button
        variant="primary"
        onClick={props.onFormat}
        disabled={!props.canFormat}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        className="min-w-[112px]"
      >
        {props.formatting && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
        <span>{props.formatting ? 'Formatting' : 'Format SQL'}</span>
      </Button>
      <span className={cn('hidden items-center gap-1 text-xs text-faint md:inline-flex')} aria-hidden="true">
        <Kbd>{MOD_KEY}</Kbd>
        <Kbd>↵</Kbd>
      </span>

      <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
      <PreferencesPopover
        preferences={props.preferences}
        onChange={props.onPreferencesChange}
        compact={props.isNarrow}
      />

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
        ) : (
          <>
            <IconButton
              variant="default"
              label="Restore previous input"
              icon={<Undo2 />}
              onClick={props.onRestore}
              disabled={!props.canRestore}
            />
            <IconButton
              variant="default"
              label="Use output as input"
              icon={<ArrowLeftRight />}
              onClick={props.onSwap}
              disabled={!props.canSwap}
              tooltipAlign="end"
            />
          </>
        )}
      </div>
    </div>
  )
}
