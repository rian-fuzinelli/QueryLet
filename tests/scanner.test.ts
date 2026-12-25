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

describe('dialect-specific strings', () => {
  it.each(["q'[it's  a -- b]'", "Q'{x'y}'", "q'<a>'", "q'(a)'", "q'!it's ok!'", "nq'|a'b|'"])('reads the Oracle literal %s as one string', (literal) => {
    const segments = scanSql(`select ${literal} from dual`, 'oracle')
    expect(segments.map((s) => s.kind)).toEqual(['code', 'string', 'code'])
    expect(segments[1].text).toBe(literal.slice(literal.indexOf("'")))
  })

  it('does not mistake an identifier ending in q for an Oracle literal', () => {
    const segments = scanSql("select seq'a', 'b' from dual", 'oracle')
    expect(segments.filter((s) => s.kind === 'string').map((s) => s.text)).toEqual(["'a'", "'b'"])
  })

  it.each(['mysql', 'mariadb'] as const)('honours backslash escapes in double quotes in %s', (dialect) => {
    const quoted = scanSql(String.raw`select "x\"y", b`, dialect).filter((s) => s.kind === 'quoted-identifier')
    expect(quoted.map((s) => s.text)).toEqual([String.raw`"x\"y"`])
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

  it.each([
    ['a minus sign pair that became a comment', 'select a - -1', 'select a --1'],
    ['code swallowed by a line comment', 'select a -- note\nfrom t', 'select a -- note from t'],
    ['two words joined into one', 'select a b from t', 'select ab from t'],
    ['one word split in two', 'select ab from t', 'select a b from t'],
  ])('detects %s', (_, before, after) => {
    expect(canonicalize(before, 'postgresql')).not.toBe(canonicalize(after, 'postgresql'))
  })

  it.each([
    ['around operators and punctuation', 'select a+b,count( * )from t', 'SELECT a + b, count(*) FROM t'],
    ['between a comment and the code around it', 'select/* x */a', 'SELECT /* x */ a'],
    ['at the end of a line comment', 'select a--x\n  from t', 'SELECT\n  a --x\nFROM\n  t'],
  ])('ignores spacing %s', (_, before, after) => {
    expect(canonicalize(before, 'postgresql')).toBe(canonicalize(after, 'postgresql'))
  })

  it('detects changed tokens', () => {
    expect(canonicalize('select a from t', 'postgresql')).not.toBe(canonicalize('select b from t', 'postgresql'))
  })
})
