import { describe, expect, it } from 'vitest'
import { DIALECT_IDS, DIALECTS } from '../src/features/sql-formatter/dialects'
import { formatSql } from '../src/features/sql-formatter/format'
import { DEFAULT_PREFERENCES, sanitizePreferences } from '../src/features/sql-formatter/preferences'
import { canonicalize, maskNonCode } from '../src/lib/sqlScanner'

const prefs = (dialect: (typeof DIALECT_IDS)[number]) => ({ ...DEFAULT_PREFERENCES, dialect })

describe('relational dialects', () => {
  it('lists every dialect with a distinct label', () => {
    expect(DIALECT_IDS).toHaveLength(7)
    expect(new Set(DIALECT_IDS.map((id) => DIALECTS[id].label)).size).toBe(7)
  })

  it.each(DIALECT_IDS)('formats a basic query in %s', (dialect) => {
    const result = formatSql('select a,b from t where a=1 and b=2', prefs(dialect))
    expect(result).toMatchObject({ ok: true })
    if (result.ok) expect(result.output).toContain('SELECT')
  })

  it.each(DIALECT_IDS)('accepts %s as a stored preference', (dialect) => {
    expect(sanitizePreferences({ dialect }).dialect).toBe(dialect)
  })

  it('treats MySQL backticks, hash comments and backslash escapes as non-code', () => {
    const sql = "select `a;b`, 'it\\'s; ok' # tail; here\nfrom t;"
    expect(maskNonCode(sql, 'mysql')).not.toContain('b`')
    expect(maskNonCode(sql, 'mysql').match(/;/g)).toHaveLength(1)
    expect(canonicalize(sql, 'mysql')).toContain('`a;b`')
  })

  it('keeps backticks intact when formatting MySQL', () => {
    const result = formatSql('select `order id` from `my table`', prefs('mysql'))
    expect(result.ok && result.output).toContain('`order id`')
    expect(result.ok && result.warning).toBeFalsy()
  })
})
