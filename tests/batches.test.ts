import { describe, expect, it } from 'vitest'
import { splitBatches } from '../src/features/sql-formatter/batches'

describe('splitBatches', () => {
  it('splits on GO lines and records repeat counts and start lines', () => {
    const batches = splitBatches('select 1\nGO\nselect 2\n  go 3  \nselect 3')
    expect(batches.map((b) => b.sql)).toEqual(['select 1', 'select 2', 'select 3'])
    expect(batches.map((b) => (b.separator === null ? 'none' : b.separator.count))).toEqual([null, 3, 'none'])
    expect(batches.map((b) => b.startLine)).toEqual([0, 2, 4])
  })

  it('ignores GO that is part of a statement, a string or a comment', () => {
    expect(splitBatches('select go from t')).toHaveLength(1)
    expect(splitBatches("select '\nGO\n'")).toHaveLength(1)
    expect(splitBatches('/*\nGO\n*/ select 1')).toHaveLength(1)
  })
})
