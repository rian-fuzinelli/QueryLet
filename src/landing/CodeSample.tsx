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
    else if (KEYWORDS.has(token.toLowerCase())) {
      out.push(<span key={i++} className="ql-kw" style={{ color: 'var(--syn-keyword)' }}>{token}</span>)
      continue
    }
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
  /** Reveal lines one after another (the hero demo). */
  animate?: boolean
  /** Shown instead of the code while it is not ready yet. */
  pending?: ReactNode
  /** Changing this replays the line animation. */
  runKey?: number
  className?: string
}

/** A code block dressed like a file on GitHub. */
export function CodeSample({ filename, code, wrap = false, badge, animate = false, pending, runKey, className }: CodeSampleProps) {
  const lines = code.split('\n')
  return (
    <figure className={`flex min-w-0 flex-col overflow-hidden rounded-md border border-line bg-bg ${className ?? ''}`}>
      <figcaption className="flex h-10 items-center gap-2 border-b border-line bg-panel px-3">
        <span className="font-mono text-xs font-semibold text-fg">{filename}</span>
        <span className="text-xs text-muted">
          {lines.length} {lines.length === 1 ? 'line' : 'lines'}
        </span>
        {badge && <span className="ml-auto">{badge}</span>}
      </figcaption>
      {pending ? (
        <div style={{ minHeight: `${lines.length * 12.5 * 1.7 + 24}px` }}>{pending}</div>
      ) : (
      <pre key={runKey} className="overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.7]">
        <code className="grid">
          {lines.map((line, index) => (
            <span
              key={index}
              className={animate ? 'ql-line-in grid grid-cols-[2.75rem_1fr]' : 'grid grid-cols-[2.75rem_1fr]'}
              style={animate ? { animationDelay: `${index * 55}ms` } : undefined}
            >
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
      )}
    </figure>
  )
}
