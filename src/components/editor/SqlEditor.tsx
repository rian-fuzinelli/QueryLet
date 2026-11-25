import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, indentOnInput } from '@codemirror/language'
import { Annotation, Compartment, EditorSelection, EditorState, Prec } from '@codemirror/state'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder as placeholderExtension,
  type KeyBinding,
} from '@codemirror/view'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import type { DialectId } from '../../features/sql-formatter/dialects'
import {
  editorTheme,
  errorLineField,
  functionHighlighter,
  functionTheme,
  highlighting,
  setErrorLine,
  sqlLanguage,
} from './editorExtensions'

export interface SqlEditorHandle {
  focus(): void
  /** Moves the cursor to a 1-based line and column and scrolls it into view. */
  goTo(line: number, column?: number): void
}

export interface SqlEditorProps {
  value: string
  dialect: DialectId
  label: string
  readOnly?: boolean
  /** Soft-wrap long lines (useful for unformatted input). */
  wrap?: boolean
  placeholder?: string
  onChange?: (value: string) => void
  /** Shortcuts that take priority over the editor's own bindings. */
  shortcuts?: KeyBinding[]
  errorLine?: number | null
  ref?: Ref<SqlEditorHandle>
}

const External = Annotation.define<boolean>()

export function SqlEditor({
  value,
  dialect,
  label,
  readOnly = false,
  wrap = false,
  placeholder,
  onChange,
  shortcuts,
  errorLine = null,
  ref,
}: SqlEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const languageCompartment = useRef(new Compartment())
  const onChangeRef = useRef(onChange)
  const shortcutsRef = useRef(shortcuts)
  // The last value the editor reported, so typing never round-trips a full
  // document comparison through React.
  const lastValueRef = useRef(value)

  useEffect(() => {
    onChangeRef.current = onChange
    shortcutsRef.current = shortcuts
  })

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    // Bindings delegate to the latest props through a ref, so the editor never
    // needs to be rebuilt when callbacks change.
    const delegatingKeymap: KeyBinding[] = (shortcutsRef.current ?? []).map((binding) => ({
      key: binding.key,
      preventDefault: true,
      run: (view) => {
        const current = shortcutsRef.current?.find((b) => b.key === binding.key)
        return current?.run?.(view) ?? false
      },
    }))

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          Prec.highest(keymap.of(delegatingKeymap)),
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          highlightActiveLine(),
          keymap.of([...defaultKeymap, ...historyKeymap, ...(readOnly ? [] : [indentWithTab])]),
          languageCompartment.current.of(sqlLanguage(dialect)),
          highlighting,
          functionHighlighter,
          functionTheme,
          editorTheme,
          errorLineField,
          EditorState.readOnly.of(readOnly),
          wrap ? EditorView.lineWrapping : [],
          EditorState.tabSize.of(4),
          EditorView.contentAttributes.of({
            'aria-label': label,
            'aria-multiline': 'true',
            spellcheck: 'false',
            autocorrect: 'off',
            autocapitalize: 'off',
            ...(readOnly ? { 'aria-readonly': 'true' } : {}),
          }),
          placeholder ? placeholderExtension(placeholder) : [],
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            if (update.transactions.some((tr) => tr.annotation(External))) return
            const next = update.state.doc.toString()
            lastValueRef.current = next
            onChangeRef.current?.(next)
          }),
        ],
      }),
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // The editor is created once; later prop changes are applied below.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view || value === lastValueRef.current) return
    lastValueRef.current = value
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
      selection: EditorSelection.cursor(0),
      annotations: [External.of(true)],
      scrollIntoView: true,
    })
  }, [value])

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: languageCompartment.current.reconfigure(sqlLanguage(dialect)),
    })
  }, [dialect])

  useEffect(() => {
    viewRef.current?.dispatch({ effects: setErrorLine.of(errorLine) })
  }, [errorLine, value])

  useImperativeHandle(ref, () => ({
    focus: () => viewRef.current?.focus(),
    goTo(line, column = 1) {
      const view = viewRef.current
      if (!view) return
      const target = view.state.doc.line(Math.min(Math.max(line, 1), view.state.doc.lines))
      const pos = Math.min(target.from + Math.max(column - 1, 0), target.to)
      view.dispatch({ selection: EditorSelection.cursor(pos), scrollIntoView: true })
      view.focus()
    },
  }))

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden [&_.cm-editor]:h-full" />
}
