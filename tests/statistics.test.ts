import { describe, expect, it } from 'vitest'
import { computeStatistics } from '../src/features/query-statistics/statistics'

describe('computeStatistics', () => {
  it('returns zeros for empty input', () => {
    expect(computeStatistics('', 'postgresql')).toEqual({ lines: 0, characters: 0, statements: 0 })
  })

  it('counts lines, characters and statements', () => {
    expect(computeStatistics('select 1;\nselect 2;', 'postgresql')).toEqual({ lines: 2, characters: 19, statements: 2 })
  })

  it('counts a final statement without a semicolon', () => {
    expect(computeStatistics('select 1; select 2', 'postgresql').statements).toBe(2)
  })

  it('ignores semicolons in strings and comments', () => {
    expect(computeStatistics("select ';;' -- ;\n/* ; */", 'postgresql').statements).toBe(1)
  })

  it('ignores a statement made only of comments', () => {
    expect(computeStatistics('select 1; -- done', 'postgresql').statements).toBe(1)
  })

  it('treats GO as a statement boundary in T-SQL', () => {
    expect(computeStatistics('select 1\nGO\nselect 2', 'tsql').statements).toBe(2)
    expect(computeStatistics('select 1\nGO\nselect 2', 'postgresql').statements).toBe(1)
  })
})
