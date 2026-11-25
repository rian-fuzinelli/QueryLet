import { Eraser } from 'lucide-react'
import type { KeyBinding } from '@codemirror/view'
import type { Ref } from 'react'
import { DIALECT_IDS, DIALECTS, type DialectId } from '../../features/sql-formatter/dialects'
import type { QueryExample } from '../../features/query-examples/examples'
import { MOD_KEY } from '../../lib/platform'
import { cn } from '../../lib/cn'
import { IconButton } from '../ui/Button'
import { SegmentedControl } from '../ui/SegmentedControl'
import { PanelHeader } from './PanelHeader'
import { SampleMenu } from './SampleMenu'
import { SqlEditor, type SqlEditorHandle } from './SqlEditor'

interface InputPanelProps {
  value: string
  onChange: (value: string) => void
  dialect: DialectId
  onDialectChange: (dialect: DialectId) => void
  onLoadExample: (example: QueryExample) => void
  onClear: () => void
  clearArmed: boolean
  shortcuts: KeyBinding[]
  errorLine: number | null
  editorRef: Ref<SqlEditorHandle>
  hidden?: boolean
}

const DIALECT_OPTIONS = DIALECT_IDS.map((id) => ({
  value: id,
  label: DIALECTS[id].shortLabel,
  title: DIALECTS[id].label,
}))

export function InputPanel(props: InputPanelProps) {
  return (
    <section
      aria-labelledby="input-title"
      className={cn('flex min-h-0 min-w-0 flex-1 flex-col', props.hidden && 'hidden')}
    >
      <PanelHeader title="Input" id="input-title">
        <SegmentedControl
          label="SQL dialect"
          options={DIALECT_OPTIONS}
          value={props.dialect}
          onChange={props.onDialectChange}
        />
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <SampleMenu onSelect={props.onLoadExample} />
        <IconButton
          label={props.clearArmed ? 'Press again to clear' : 'Clear input'}
          hint={`${MOD_KEY} ⇧ ⌫`}
          icon={<Eraser />}
          onClick={props.onClear}
          disabled={props.value === ''}
          tooltipAlign="end"
          className={props.clearArmed ? 'bg-danger-soft text-danger hover:bg-danger-soft hover:text-danger' : undefined}
        />
      </PanelHeader>
      <div className="min-h-0 flex-1">
        <SqlEditor
          ref={props.editorRef}
          label="SQL input"
          value={props.value}
          onChange={props.onChange}
          dialect={props.dialect}
          shortcuts={props.shortcuts}
          errorLine={props.errorLine}
          placeholder="Paste or type SQL here"
          wrap
        />
      </div>
    </section>
  )
}
