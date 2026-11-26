import { DIALECTS, type DialectId } from '../features/sql-formatter/dialects'

/**
 * A small lexical scanner that only knows where code ends and literals or
 * comments begin. It does not parse SQL and is never used to format it.
 *
 * It exists so that statistics, T-SQL batch splitting and the post-format
 * safety check never mistake a semicolon or `GO` inside a string or comment
 * for real syntax.
 */
export type SegmentKind = 'code' | 'string' | 'quoted-identifier' | 'comment'

export interface Segment {
  kind: SegmentKind
  text: string
  start: number
}

const IDENT_CHAR = /[A-Za-z0-9_$]/
const DOLLAR_TAG = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/

export function scanSql(sql: string, dialectId: DialectId): Segment[] {
  const dialect = DIALECTS[dialectId]
  const segments: Segment[] = []
  const length = sql.length
  let codeStart = 0
  let i = 0

  const push = (kind: SegmentKind, start: number, end: number) => {
    if (end > start) segments.push({ kind, text: sql.slice(start, end), start })
  }
  const flushCode = (end: number) => push('code', codeStart, end)

  while (i < length) {
    const ch = sql[i]
    const next = sql[i + 1]
    let end = -1
    let kind: SegmentKind = 'code'

    if ((ch === '-' && next === '-') || (ch === '#' && dialect.hashComments)) {
      kind = 'comment'
      const newline = sql.indexOf('\n', i)
      end = newline === -1 ? length : newline
    } else if (ch === '/' && next === '*') {
      // Nested block comments are only valid in some dialects, but treating
      // them as nested is harmless for the checks that use this scanner.
      kind = 'comment'
      let depth = 0
      let j = i
      while (j < length) {
        if (sql[j] === '/' && sql[j + 1] === '*') {
          depth++
          j += 2
        } else if (sql[j] === '*' && sql[j + 1] === '/') {
          depth--
          j += 2
          if (depth === 0) break
        } else {
          j++
        }
      }
      end = Math.min(j, length)
    } else if (ch === "'") {
      kind = 'string'
      const prev = sql[i - 1]
      const isEscapeString =
        dialect.backslashStrings ||
        (dialect.escapeStrings && (prev === 'E' || prev === 'e') && !IDENT_CHAR.test(sql[i - 2] ?? ''))
      end = scanQuoted(sql, i, "'", isEscapeString)
    } else if (ch === '"') {
      kind = 'quoted-identifier'
      end = scanQuoted(sql, i, '"', false)
    } else if (ch === '`' && dialect.backtickIdentifiers) {
      kind = 'quoted-identifier'
      end = scanQuoted(sql, i, '`', false)
    } else if (ch === '[' && dialect.bracketIdentifiers) {
      kind = 'quoted-identifier'
      end = scanQuoted(sql, i, ']', false)
    } else if (ch === '$' && dialect.dollarQuotedStrings && !IDENT_CHAR.test(sql[i - 1] ?? '')) {
      const match = DOLLAR_TAG.exec(sql.slice(i, i + 64))
      if (match) {
        kind = 'string'
        const tag = match[0]
        const close = sql.indexOf(tag, i + tag.length)
        end = close === -1 ? length : close + tag.length
      }
    }

    if (end === -1) {
      i++
      continue
    }
    flushCode(i)
    push(kind, i, end)
    i = end
    codeStart = end
  }
  flushCode(length)
  return segments
}

/** Returns the index just past the closing quote (or the end of input). */
function scanQuoted(sql: string, start: number, close: string, backslashEscapes: boolean): number {
  let j = start + 1
  while (j < sql.length) {
    const c = sql[j]
    if (backslashEscapes && c === '\\') {
      j += 2
      continue
    }
    if (c === close) {
      // A doubled closing character is an escaped literal character.
      if (sql[j + 1] === close) {
        j += 2
        continue
      }
      return j + 1
    }
    j++
  }
  return sql.length
}

/**
 * Replaces everything that is not code with spaces, keeping newlines so that
 * offsets and line numbers still line up with the original text.
 */
export function maskNonCode(sql: string, dialectId: DialectId): string {
  return scanSql(sql, dialectId)
    .map((segment) =>
      segment.kind === 'code' ? segment.text : segment.text.replace(/[^\n]/g, ' '),
    )
    .join('')
}

/**
 * A canonical form used to check that formatting only changed whitespace and
 * letter case. String literals and quoted identifiers must match exactly;
 * code and comments are compared without whitespace, case-insensitively for
 * code.
 */
export function canonicalize(sql: string, dialectId: DialectId): string {
  return scanSql(sql, dialectId)
    .map((segment) => {
      switch (segment.kind) {
        case 'code':
          return segment.text.replace(/\s+/g, '').toLowerCase()
        case 'comment':
          return segment.text.replace(/\s+/g, '')
        default:
          return segment.text
      }
    })
    .join('')
}
