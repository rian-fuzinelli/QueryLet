import { maskNonCode } from '../../lib/sqlScanner'
import { DIALECTS, type DialectId } from '../sql-formatter/dialects'

export interface QueryStatistics {
  lines: number
  characters: number
  /**
   * Approximate: statements are counted by semicolons (and `GO` separators
   * for T-SQL). T-SQL statements written without semicolons count as one.
   */
  statements: number
}

const GO_LINE = /^[ \t]*go(?:[ \t]+\d+)?[ \t]*;?[ \t]*$/gim

export function computeStatistics(sql: string, dialectId: DialectId): QueryStatistics {
  if (sql.length === 0) return { lines: 0, characters: 0, statements: 0 }

  let code = maskNonCode(sql, dialectId)
  if (DIALECTS[dialectId].batchSeparator) code = code.replace(GO_LINE, ';')

  const statements = code.split(';').filter((chunk) => chunk.trim() !== '').length

  return {
    lines: sql.split('\n').length,
    characters: sql.length,
    statements,
  }
}
