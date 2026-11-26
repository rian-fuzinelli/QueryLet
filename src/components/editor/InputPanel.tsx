import type { KeyBinding } from '@codemirror/view'
import type { Ref } from 'react'
import type { DialectId } from '../../features/sql-formatter/dialects'
import type { QueryExample } from '../../features/query-examples/examples'
import type { QueryStatistics } from '../../features/query-statistics/statistics'
import { cn } from '../../lib/cn'
import { PaneFooter } from './PaneFooter'
import { PanelHeader } from './PanelHeader'
import { SampleMenu } from './SampleMenu'
import { SqlEditor, type SqlEditorHandle } from './SqlEditor'

interface InputPanelProps {
  value: string
  onChange: (value: string) => void
  dialect: DialectId
  onLoadExample: (example: QueryExample) => void
  shortcuts: KeyBinding[]
  errorLine: number | null
  editorRef: Ref<SqlEditorHandle>
  statistics: QueryStatistics
  hidden?: boolean
}

export function InputPanel(props: InputPanelProps) {
  return (
    <section
      aria-labelledby="input-title"
      className={cn(
        'ql-code flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line',
        props.hidden && 'hidden',
      )}
    >
      <PanelHeader title="Your SQL" id="input-title" meta={describeStatistics(props.statistics)}>
        <SampleMenu onSelect={props.onLoadExample} />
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
      <PaneFooter dialect={props.dialect} />
    </section>
  )
}

const count = new Intl.NumberFormat('en-US')

function plural(n: number, word: string) {
  return `${count.format(n)} ${word}${n === 1 ? '' : 's'}`
}

/** "24 lines · 612 chars · 2 statements", like GitHub's file header. */
function describeStatistics(stats: QueryStatistics): string {
  if (stats.characters === 0) return 'empty'
  return `${plural(stats.lines, 'line')} · ${plural(stats.characters, 'char')} · ${plural(stats.statements, 'statement')}`
}
