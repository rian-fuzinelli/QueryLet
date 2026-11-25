import { describe, expect, it } from 'vitest'
import { formatSql } from '../src/features/sql-formatter/format'
import { DEFAULT_PREFERENCES } from '../src/features/sql-formatter/preferences'
import { SAMPLE_AFTER, SAMPLE_BEFORE } from '../src/landing/sample'

describe('project page', () => {
  it('shows a before/after example that matches the real formatter output', () => {
    const result = formatSql(SAMPLE_BEFORE, { ...DEFAULT_PREFERENCES, dialect: 'postgresql' })
    expect(result).toEqual({ ok: true, output: SAMPLE_AFTER })
  })
})
