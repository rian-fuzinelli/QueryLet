import { MariaSQL, MSSQL, MySQL, PLSQL, PostgreSQL, SQLite, StandardSQL, sql, type SQLDialect } from '@codemirror/lang-sql'
import { HighlightStyle, syntaxHighlighting, syntaxTree } from '@codemirror/language'
import { RangeSetBuilder, StateEffect, StateField, type Extension } from '@codemirror/state'
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view'
import { tags as t } from '@lezer/highlight'
import type { DialectId } from '../../features/sql-formatter/dialects'

const EDITOR_DIALECTS: Record<DialectId, SQLDialect> = {
  tsql: MSSQL,
  postgresql: PostgreSQL,
  mysql: MySQL,
  mariadb: MariaSQL,
  sqlite: SQLite,
  oracle: PLSQL,
  db2: StandardSQL,
}

export function sqlLanguage(dialect: DialectId): Extension {
  return sql({ dialect: EDITOR_DIALECTS[dialect], upperCaseKeywords: true })
}

/** Colours come from CSS variables so one theme serves dark and light mode. */
export const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    color: 'var(--syn-identifier)',
    backgroundColor: 'transparent',
    fontSize: '13px',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.65',
    fontVariantLigatures: 'none',
  },
  '.cm-content': { padding: '12px 0', caretColor: 'var(--ql-accent)' },
  '.cm-line': { padding: '0 16px 0 12px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--ql-accent)', borderLeftWidth: '2px' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
    { backgroundColor: 'var(--ql-selection) !important' },
  '.cm-activeLine': { backgroundColor: 'var(--ql-active-line)' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--ql-text-faint)',
    border: 'none',
    paddingLeft: '8px',
  },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '28px', padding: '0 4px 0 0', fontSize: '12px' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--ql-text-muted)' },
  '.cm-matchingBracket': {
    backgroundColor: 'var(--ql-accent-soft)',
    outline: '1px solid var(--ql-border-strong)',
    color: 'inherit',
  },
  '.cm-placeholder': { color: 'var(--ql-text-faint)', fontStyle: 'normal' },
  '.cm-sql-error-line': { backgroundColor: 'var(--ql-danger-soft)' },
  '.cm-tooltip': {
    backgroundColor: 'var(--ql-raised)',
    border: '1px solid var(--ql-border-strong)',
    borderRadius: '6px',
  },
})

export const sqlHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--syn-keyword)' },
  { tag: [t.typeName], color: 'var(--syn-type)' },
  { tag: [t.standard(t.name)], color: 'var(--syn-function)' },
  { tag: [t.string], color: 'var(--syn-string)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--syn-number)' },
  { tag: [t.lineComment, t.blockComment, t.comment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: t.special(t.string), color: 'var(--syn-quoted)' },
  { tag: t.special(t.name), color: 'var(--syn-variable)' },
  { tag: t.name, color: 'var(--syn-identifier)' },
  { tag: [t.operator], color: 'var(--syn-operator)' },
  { tag: [t.punctuation, t.paren, t.bracket, t.brace], color: 'var(--syn-punctuation)' },
])

export const highlighting = syntaxHighlighting(sqlHighlightStyle)

/**
 * The SQL grammar does not know which identifiers are functions (it tags many
 * built-ins such as COUNT or LOWER as keywords), so names directly followed by
 * an opening parenthesis are marked as function calls, except for keywords
 * that are commonly followed by a parenthesised list.
 */
const functionMark = Decoration.mark({ class: 'cm-sql-function' })

const NOT_FUNCTIONS = new Set([
  'all', 'and', 'any', 'apply', 'as', 'by', 'check', 'conflict', 'constraint', 'cross', 'distinct',
  'except', 'exists', 'from', 'in', 'insert', 'intersect', 'into', 'join', 'key', 'lateral', 'not',
  'on', 'or', 'outer', 'over', 'primary', 'references', 'returning', 'select', 'set', 'some',
  'table', 'top', 'union', 'unique', 'update', 'using', 'values', 'where', 'with', 'within',
])

function functionDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const doc = view.state.doc
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter(node) {
        if (node.name !== 'Identifier' && node.name !== 'Builtin' && node.name !== 'Keyword') return
        if (node.name === 'Keyword' && NOT_FUNCTIONS.has(doc.sliceString(node.from, node.to).toLowerCase())) return
        let pos = node.to
        const limit = Math.min(doc.length, pos + 40)
        while (pos < limit) {
          const ch = doc.sliceString(pos, pos + 1)
          if (ch !== ' ' && ch !== '\t') break
          pos++
        }
        if (doc.sliceString(pos, pos + 1) === '(') builder.add(node.from, node.to, functionMark)
      },
    })
  }
  return builder.finish()
}

export const functionHighlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = functionDecorations(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
        this.decorations = functionDecorations(update.view)
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
)

export const functionTheme = EditorView.baseTheme({
  '.cm-sql-function, .cm-sql-function *': { color: 'var(--syn-function) !important' },
})

/** Highlights the line a formatting error points at. */
export const setErrorLine = StateEffect.define<number | null>()

const errorLineDecoration = Decoration.line({ class: 'cm-sql-error-line' })

export const errorLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    let next = value.map(tr.changes)
    for (const effect of tr.effects) {
      if (!effect.is(setErrorLine)) continue
      const line = effect.value
      if (line === null || line < 1 || line > tr.state.doc.lines) {
        next = Decoration.none
      } else {
        const from = tr.state.doc.line(line).from
        next = Decoration.set([errorLineDecoration.range(from)])
      }
    }
    return next
  },
  provide: (field) => EditorView.decorations.from(field),
})
