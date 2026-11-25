import { maskNonCode } from '../../lib/sqlScanner'

/**
 * SQL Server tools treat a line containing only `GO` (optionally followed by a
 * repeat count) as a batch separator. It is not T-SQL, so sql-formatter does
 * not understand it and would join it with the next statement. We split the
 * script into batches, format each one on its own and put the separators back.
 */
export interface Batch {
  /** SQL text of the batch, without the separator line. */
  sql: string
  /** Line number (0-based) in the original input where the batch starts. */
  startLine: number
  /** The separator that follows this batch, e.g. `GO` or `GO 5`. */
  separator: { count: number | null } | null
}

const GO_LINE = /^[ \t]*go(?:[ \t]+(\d+))?[ \t]*;?[ \t]*$/i

export function splitBatches(sql: string): Batch[] {
  const lines = sql.split('\n')
  // Masking hides comments and strings, so a `GO` inside them never matches.
  const maskedLines = maskNonCode(sql, 'tsql').split('\n')
  const batches: Batch[] = []
  let current: string[] = []
  let startLine = 0

  maskedLines.forEach((masked, index) => {
    const match = GO_LINE.exec(masked)
    if (match) {
      batches.push({
        sql: current.join('\n'),
        startLine,
        separator: { count: match[1] ? Number(match[1]) : null },
      })
      current = []
      startLine = index + 1
    } else {
      current.push(lines[index])
    }
  })
  batches.push({ sql: current.join('\n'), startLine, separator: null })
  return batches
}
