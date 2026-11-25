import { describe, expect, it } from 'vitest'
import { canonicalize, maskNonCode, scanSql } from '../src/lib/sqlScanner'

describe('scanSql', () => {
  it('splits code, strings and comments', () => {
    const kinds = scanSql("select 'a;b' -- c;\nfrom t /* d; */", 'postgresql').map((s) => s.kind)
    expect(kinds).toEqual(['code', 'string', 'code', 'comment', 'code', 'comment'])
  })

  it('handles doubled quotes inside strings', () => {
    const strings = scanSql("select 'It''s', 'x'", 'postgresql').filter((s) => s.kind === 'string')
    expect(strings.map((s) => s.text)).toEqual(["'It''s'", "'x'"])
  })

  it('handles nested block comments', () => {
    const comments = scanSql('select /* a /* b */ c */ 1', 'tsql').filter((s) => s.kind === 'comment')
    expect(comments.map((s) => s.text)).toEqual(['/* a /* b */ c */'])
  })

  it('recognises bracket identifiers only in T-SQL', () => {
    expect(scanSql('select [a;b]', 'tsql').some((s) => s.kind === 'quoted-identifier')).toBe(true)
    expect(scanSql('select arr[1]', 'postgresql').some((s) => s.kind === 'quoted-identifier')).toBe(false)
  })

  it('recognises dollar quotes and E-strings in PostgreSQL', () => {
    const pg = scanSql("select $tag$ ; $tag$, E'\\';', $1", 'postgresql').filter((s) => s.kind === 'string')
    expect(pg.map((s) => s.text)).toEqual(['$tag$ ; $tag$', "E'\\';'".slice(1)])
  })
})

describe('maskNonCode', () => {
  it('blanks out literals and comments but keeps length and newlines', () => {
    const sql = "a 'x;y'\n-- z;\nb"
    const masked = maskNonCode(sql, 'postgresql')
    expect(masked).toHaveLength(sql.length)
    expect(masked).not.toContain(';')
    expect(masked.split('\n')).toHaveLength(3)
  })
})

describe('canonicalize', () => {
  it('ignores whitespace and keyword case', () => {
    expect(canonicalize('SELECT  a\nFROM t', 'postgresql')).toBe(canonicalize('select a from t', 'postgresql'))
  })

  it('detects changes inside string literals', () => {
    expect(canonicalize("select 'A'", 'postgresql')).not.toBe(canonicalize("select 'a'", 'postgresql'))
  })

  it('detects changed tokens', () => {
    expect(canonicalize('select a from t', 'postgresql')).not.toBe(canonicalize('select b from t', 'postgresql'))
  })
})
