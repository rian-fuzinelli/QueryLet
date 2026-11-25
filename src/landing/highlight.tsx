import type { ReactNode } from 'react'

/**
 * Lightweight colouring for the project page (the hero card and the
 * playground). The formatter itself uses CodeMirror's real SQL grammar.
 */
const KEYWORDS = new Set(
  (
    'select from where and or not join left right inner outer full cross apply on as group by order having desc asc with limit offset ' +
    'fetch next rows only in is null case when then else end distinct top union all exists between like ilike insert into values ' +
    'update set delete returning conflict do nothing over partition create table alter drop index primary key references default ' +
    'declare begin commit rollback go merge using matched output exec'
  ).split(' '),
)
const TOKEN = /('(?:[^']|'')*'?|--[^\n]*|\b\d+(?:\.\d+)?\b|[@$]?\b[A-Za-z_][A-Za-z0-9_]*\b|\s+|.)/g

export function highlightSql(sql: string): ReactNode[] {
  const out: ReactNode[] = []
  let match: RegExpExecArray | null
  let i = 0
  TOKEN.lastIndex = 0
  while ((match = TOKEN.exec(sql)) !== null) {
    const token = match[0]
    let style: string | undefined
    let className: string | undefined
    if (token.startsWith("'")) style = 'var(--syn-string)'
    else if (token.startsWith('--')) style = 'var(--syn-comment)'
    else if (/^\d/.test(token)) style = 'var(--syn-number)'
    else if (/^[@$]/.test(token)) style = 'var(--syn-variable)'
    else if (KEYWORDS.has(token.toLowerCase())) {
      style = 'var(--syn-keyword)'
      className = 'ql-kw'
    } else if (/^[A-Za-z_]/.test(token) && sql[TOKEN.lastIndex] === '(') style = 'var(--syn-function)'
    else if (/^[(),.;*=<>:+-]$/.test(token)) style = 'var(--syn-punctuation)'
    out.push(
      style ? (
        <span key={i++} className={className} style={{ color: style }}>
          {token}
        </span>
      ) : (
        token
      ),
    )
  }
  return out
}
