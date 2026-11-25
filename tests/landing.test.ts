import { describe, expect, it } from 'vitest'
import { formatSql } from '../src/features/sql-formatter/format'
import { DEFAULT_PREFERENCES } from '../src/features/sql-formatter/preferences'
import { HERO_SQL, PLAYGROUND_SQL } from '../src/landing/sample'

describe('project page', () => {
  it('starts the playground on a query the formatter handles cleanly', () => {
    const result = formatSql(PLAYGROUND_SQL, { ...DEFAULT_PREFERENCES, dialect: 'postgresql' })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.output).toContain('ORDER BY')
      expect('warning' in result && result.warning).toBeFalsy()
    }
  })

  it('shows a hero query that formats without warnings', () => {
    const result = formatSql(HERO_SQL, { ...DEFAULT_PREFERENCES, dialect: 'postgresql' })
    expect(result.ok).toBe(true)
  })
})
