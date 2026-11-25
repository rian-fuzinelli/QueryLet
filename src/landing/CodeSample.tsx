import type { ReactNode } from 'react'

/**
 * Display-only colouring for the fixed examples on the project page. It only
 * paints a known, static snippet; real highlighting in the formatter is done
 * by CodeMirror's SQL grammar.
 */
const KEYWORDS = new Set([
  'select', 'from', 'where', 'and', 'or', 'join', 'left', 'inner', 'on', 'as', 'group', 'by', 'order',
  'having', 'desc', 'asc', 'with', 'limit', 'in', 'is', 'null', 'not', 'case', 'when', 'then', 'else', 'end',
])
const TOKEN = /('(?:[^']|'')*'|--[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|\s+|.)/g

function colour(sql: string): ReactNode[] {
  const out: ReactNode[] = []
  let match: RegExpExecArray | null
  let i = 0
  TOKEN.lastIndex = 0
  while ((match = TOKEN.exec(sql)) !== null) {
    const token = match[0]
    let style: string | undefined
    if (token.startsWith("'")) style = 'var(--syn-string)'
    else if (token.startsWith('--')) style = 'var(--syn-comment)'
    else if (/^\d/.test(token)) style = 'var(--syn-number)'
    else if (KEYWORDS.has(token.toLowerCase())) style = 'var(--syn-keyword)'
    else if (/^[A-Za-z_]/.test(token) && sql[TOKEN.lastIndex] === '(') style = 'var(--syn-function)'
    else if (/^[(),.;*=<>]$/.test(token)) style = 'var(--syn-punctuation)'
    out.push(style ? <span key={i++} style={{ color: style }}>{token}</span> : token)
  }
  return out
}

interface CodeSampleProps {
  filename: string
  code: string
  /** Wrap long lines (for the unformatted "before" sample). */
  wrap?: boolean
  badge?: ReactNode
}

/** A code block dressed like a file on GitHub. */
export function CodeSample({ filename, code, wrap = false, badge }: CodeSampleProps) {
  const lines = code.split('\n')
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-md border border-line bg-bg">
      <figcaption className="flex h-10 items-center gap-2 border-b border-line bg-panel px-3">
        <span className="font-mono text-xs font-semibold text-fg">{filename}</span>
        <span className="text-xs text-muted">
          {lines.length} {lines.length === 1 ? 'line' : 'lines'}
        </span>
        {badge && <span className="ml-auto">{badge}</span>}
      </figcaption>
      <pre className="overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.7]">
        <code className="grid">
          {lines.map((line, index) => (
            <span key={index} className="grid grid-cols-[2.75rem_1fr]">
              <span className="select-none pr-3 text-right text-faint" aria-hidden="true">
                {index + 1}
              </span>
              <span className={wrap ? 'whitespace-pre-wrap break-words pr-4' : 'whitespace-pre pr-4'}>
                {colour(line)}
                {line === '' && ' '}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  )
}
