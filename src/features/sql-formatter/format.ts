import { db2, formatDialect, mariadb, mysql, plsql, postgresql, sqlite, transactsql, type DialectOptions } from 'sql-formatter'
import { canonicalize } from '../../lib/sqlScanner'
import { splitBatches } from './batches'
import { DIALECTS, type DialectId } from './dialects'
import { toFormatterOptions, type FormatPreferences } from './preferences'

export interface FormatError {
  /** Human-readable summary, safe to show in the UI. */
  message: string
  /** 1-based position in the original input, when the formatter reported one. */
  line?: number
  column?: number
}

export type FormatResult =
  | {
      ok: true
      output: string
      /**
       * Set when the output differs from the input in more than whitespace and
       * letter case. The output is still returned so the user can inspect it,
       * but the UI must say that it needs review.
       */
      warning?: string
    }
  | { ok: false; error: FormatError }

// Importing only the supported dialect definitions keeps the other
// sql-formatter dialects out of the bundle.
const FORMATTER_DIALECTS: Record<DialectId, DialectOptions> = {
  tsql: transactsql,
  postgresql,
  mysql,
  mariadb,
  sqlite,
  oracle: plsql,
  db2,
}

export const CONTENT_CHANGED_WARNING =
  'The formatted SQL differs from the input in more than whitespace and letter case. Review it before using it.'

/**
 * Formats SQL for the given preferences. Never throws: formatter failures are
 * returned as structured errors so the caller can keep the user's input intact.
 */
export function formatSql(sql: string, prefs: FormatPreferences): FormatResult {
  if (sql.trim() === '') return { ok: true, output: '' }

  const options = { ...toFormatterOptions(prefs), dialect: FORMATTER_DIALECTS[prefs.dialect] }
  const dialect = DIALECTS[prefs.dialect]
  const format = (text: string) => formatDialect(text, options)

  try {
    let output: string
    if (dialect.batchSeparator) {
      const go = prefs.keywordCase === 'upper' ? 'GO' : 'go'
      const blank = '\n'.repeat(prefs.linesBetweenStatements + 1)
      const parts: string[] = []
      for (const batch of splitBatches(sql)) {
        let formatted: string
        try {
          formatted = batch.sql.trim() === '' ? '' : format(batch.sql)
        } catch (error) {
          throw offsetError(error, batch.startLine)
        }
        if (formatted !== '') parts.push(formatted)
        if (batch.separator) {
          parts.push(batch.separator.count === null ? go : `${go} ${batch.separator.count}`)
        }
      }
      // Each GO sits directly under its batch, followed by the usual spacing.
      output = parts.reduce((acc, part, index) => {
        if (index === 0) return part
        const isSeparator = /^go(\s\d+)?$/i.test(part)
        return acc + (isSeparator ? '\n' : blank) + part
      }, '')
    } else {
      output = format(sql)
    }

    if (canonicalize(sql, prefs.dialect) !== canonicalize(output, prefs.dialect)) {
      return { ok: true, output, warning: CONTENT_CHANGED_WARNING }
    }
    return { ok: true, output }
  } catch (error) {
    return { ok: false, error: toFormatError(error) }
  }
}

class OffsetError extends Error {
  readonly lineOffset: number
  constructor(original: unknown, lineOffset: number) {
    super(original instanceof Error ? original.message : String(original))
    this.lineOffset = lineOffset
  }
}

function offsetError(error: unknown, lineOffset: number): OffsetError {
  return new OffsetError(error, lineOffset)
}

const POSITION = /line (\d+) column (\d+)/i
const UNEXPECTED_TOKEN = /Parse error at token: (.+?) at line/i
const UNEXPECTED_TEXT = /Parse error: Unexpected "(.+?)" at line/i

/** Turns sql-formatter's verbose parser errors into a short, useful message. */
export function toFormatError(error: unknown): FormatError {
  const raw = error instanceof Error ? error.message : String(error)
  const lineOffset = error instanceof OffsetError ? error.lineOffset : 0
  const firstLine = raw.split('\n')[0] ?? raw
  const position = POSITION.exec(firstLine)
  const line = position ? Number(position[1]) + lineOffset : undefined
  const column = position ? Number(position[2]) : undefined
  const where = line !== undefined ? ` on line ${line}, column ${column}` : ''

  const token = UNEXPECTED_TOKEN.exec(firstLine)?.[1]
  if (token !== undefined) {
    if (token.includes('EOF')) {
      return {
        message: 'The query ends unexpectedly. Check for an unclosed parenthesis or an unfinished clause.',
        line,
        column,
      }
    }
    return { message: `Unexpected “${token.replace(/[«»]/g, '')}”${where}.`, line, column }
  }

  const text = UNEXPECTED_TEXT.exec(firstLine)?.[1]
  if (text !== undefined) {
    const hint = /^['"$[]/.test(text) ? ' Check for an unclosed string or quoted identifier.' : ''
    return { message: `Couldn't read “${text.trim()}…”${where}.${hint}`, line, column }
  }

  return {
    message: firstLine.trim() || 'The formatter could not process this SQL.',
    line,
    column,
  }
}
