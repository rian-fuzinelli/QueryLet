import { describe, expect, it } from 'vitest'
import { QUERY_EXAMPLES } from '../src/features/query-examples/examples'
import { CONTENT_CHANGED_WARNING, formatSql, toFormatError } from '../src/features/sql-formatter/format'
import { DEFAULT_PREFERENCES, type FormatPreferences } from '../src/features/sql-formatter/preferences'
import { canonicalize } from '../src/lib/sqlScanner'
import { FIXTURES } from './fixtures/queries'

const pg: FormatPreferences = { ...DEFAULT_PREFERENCES, dialect: 'postgresql' }
const ms: FormatPreferences = { ...DEFAULT_PREFERENCES, dialect: 'tsql' }

function ok(sql: string, prefs: FormatPreferences): string {
  const result = formatSql(sql, prefs)
  if (!result.ok) throw new Error(`Expected success, got: ${result.error.message}`)
  expect(result.warning).toBeUndefined()
  return result.output
}

describe('formatSql: core clauses', () => {
  it('formats a basic SELECT with uppercase keywords and 2-space indentation', () => {
    expect(ok('select a, b from t where a = 1 and b > 2 order by a desc', pg)).toBe(
      ['SELECT', '  a,', '  b', 'FROM', '  t', 'WHERE', '  a = 1', '  AND b > 2', 'ORDER BY', '  a DESC'].join('\n'),
    )
  })

  it('puts JOINs, GROUP BY and HAVING on their own lines', () => {
    const output = ok(
      'select c.id, count(*) from c join o on o.cid = c.id left join r on r.oid = o.id group by c.id having count(*) > 1',
      pg,
    )
    expect(output).toContain('\n  JOIN o ON o.cid = c.id\n')
    expect(output).toContain('\n  LEFT JOIN r ON r.oid = o.id\n')
    expect(output).toContain('\nGROUP BY\n  c.id\nHAVING\n  count(*) > 1')
  })

  it('formats INSERT, UPDATE and DELETE', () => {
    const output = ok("insert into t (a) values (1); update t set a = 2 where a = 1; delete from t where a = 2;", pg)
    expect(output).toBe(
      [
        'INSERT INTO',
        '  t (a)',
        'VALUES',
        '  (1);',
        '',
        'UPDATE t',
        'SET',
        '  a = 2',
        'WHERE',
        '  a = 1;',
        '',
        'DELETE FROM t',
        'WHERE',
        '  a = 2;',
      ].join('\n'),
    )
  })

  it('indents CASE expressions', () => {
    const output = ok("select case when a > 1 then 'x' else 'y' end as c from t", pg)
    expect(output).toContain("  CASE\n    WHEN a > 1 THEN 'x'\n    ELSE 'y'\n  END AS c")
  })

  it('indents nested subqueries one level per depth', () => {
    const output = ok('select * from t where id in (select tid from u where uid in (select id from v))', pg)
    expect(output).toContain('  id IN (\n    SELECT\n      tid\n    FROM\n      u\n    WHERE\n      uid IN (\n        SELECT\n          id\n        FROM\n          v\n      )\n  )')
  })

  it('handles CTEs', () => {
    const output = ok('with a as (select 1 as x), b as (select x from a) select * from b', pg)
    expect(output.startsWith('WITH\n  a AS (\n    SELECT\n      1 AS x\n  ),\n  b AS (')).toBe(true)
    expect(output.endsWith('SELECT\n  *\nFROM\n  b')).toBe(true)
  })

  it('returns empty output for blank input', () => {
    expect(formatSql('   \n\t', pg)).toEqual({ ok: true, output: '' })
  })
})

describe('formatSql: literals and comments', () => {
  it('preserves string literal contents exactly, including escaped quotes and keywords', () => {
    const output = ok("select 'select  *  from t' as a, 'It''s' as b from t", { ...pg, keywordCase: 'upper' })
    expect(output).toContain("'select  *  from t' AS a")
    expect(output).toContain("'It''s' AS b")
  })

  it('preserves line and block comments', () => {
    const output = ok('select a, -- the id\n b /* the name */ from t', pg)
    expect(output).toContain('-- the id')
    expect(output).toContain('/* the name */')
  })

  it('keeps quoted identifiers unchanged', () => {
    expect(ok('select "Mixed Case" from "My Table"', pg)).toContain('"Mixed Case"')
    expect(ok('select [Order Id] from [dbo].[My Orders]', ms)).toContain('[dbo].[My Orders]')
  })
})

describe('formatSql: T-SQL', () => {
  it('keeps TOP, variables, N-strings and bracket identifiers', () => {
    const output = ok("declare @n int = 3; select top (@n) [Name] from dbo.People where Country = N'BR'", ms)
    expect(output).toContain('DECLARE @n INT = 3;')
    expect(output).toContain('TOP (@n) [Name]')
    expect(output).toContain("Country = N'BR'")
  })

  it('keeps GO batch separators on their own line', () => {
    const output = ok('select 1;\ngo\nselect 2;\nGO 5', ms)
    expect(output).toBe(['SELECT', '  1;', 'GO', '', 'SELECT', '  2;', 'GO 5'].join('\n'))
  })

  it('does not treat GO inside comments or strings as a separator', () => {
    const output = ok("select 'x\ngo\ny' as s; /*\ngo\n*/ select 2", ms)
    expect(output).toContain("'x\ngo\ny'")
    expect(output.match(/^GO$/gm)).toBeNull()
  })

  it('lowercases GO with lowercase keywords', () => {
    expect(ok('select 1\nGO', { ...ms, keywordCase: 'lower' })).toBe('select\n  1\ngo')
  })
})

describe('formatSql: PostgreSQL', () => {
  it('keeps casts, JSON operators and ON CONFLICT', () => {
    const output = ok(
      "insert into t (id, doc) values (1, '{}'::jsonb) on conflict (id) do update set doc = excluded.doc returning doc->>'a'",
      pg,
    )
    expect(output).toContain("'{}'::JSONB")
    expect(output).toContain('ON CONFLICT (id) DO UPDATE')
    expect(output).toContain("doc ->> 'a'")
  })

  it('leaves dollar-quoted bodies untouched', () => {
    const output = ok('create function f() returns int as $$ select   1 $$ language sql', pg)
    expect(output).toContain('$$ select   1 $$')
  })

  it('supports positional parameters', () => {
    expect(ok('select * from t where id = $1 and name = $2', pg)).toContain('id = $1\n  AND name = $2')
  })
})

describe('formatSql: multiple statements', () => {
  it('separates statements with one blank line by default', () => {
    expect(ok('select 1; select 2;', pg)).toBe('SELECT\n  1;\n\nSELECT\n  2;')
  })

  it('uses two blank lines when configured', () => {
    expect(ok('select 1; select 2;', { ...pg, linesBetweenStatements: 2 })).toBe('SELECT\n  1;\n\n\nSELECT\n  2;')
  })
})

describe('formatSql: preferences', () => {
  const sql = 'SELECT a, CAST(b AS VARCHAR(10)) FROM t WHERE a = 1 AND b = 2'

  it('lowercases keywords', () => {
    expect(ok(sql, { ...pg, keywordCase: 'lower' })).toContain('select\n  a,')
  })

  it('indents with 4 spaces', () => {
    expect(ok(sql, { ...pg, indentation: '4' })).toContain('SELECT\n    a,')
  })

  it('indents with tabs', () => {
    expect(ok(sql, { ...pg, indentation: 'tab' })).toContain('SELECT\n\ta,')
  })

  it('places AND at the end of the line when configured', () => {
    expect(ok(sql, { ...pg, logicalOperator: 'after' })).toContain('a = 1 AND\n  b = 2')
  })

  it('applies keyword case to data types only when enabled', () => {
    expect(ok('select cast(b as varchar(10)) from t', { ...pg, caseDataTypes: true })).toContain('VARCHAR(10)')
    expect(ok('select cast(b as varchar(10)) from t', { ...pg, caseDataTypes: false })).toContain('varchar(10)')
  })

  it('does not change function name casing', () => {
    expect(ok('select Count(*), lower(x) from t', pg)).toContain('Count(*),\n  lower(x)')
  })
})

describe('formatSql: errors', () => {
  it('returns a readable error with a position for an unclosed parenthesis', () => {
    const result = formatSql('select (a from t', pg)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.message).toMatch(/ends unexpectedly/)
    expect(result.error.line).toBe(1)
  })

  it('reports an unterminated string', () => {
    const result = formatSql("select 'abc from t", pg)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.message).toMatch(/unclosed string/)
  })

  it('maps error lines in later T-SQL batches back to the original input', () => {
    const result = formatSql('select 1\nGO\nselect 2\nGO\nselect (3', ms)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.line).toBe(5)
  })

  it('never throws, whatever the input', () => {
    for (const sql of [')))', "'", '/*', 'SELECT FROM WHERE', '\u0000', 'select $$ unterminated']) {
      expect(() => formatSql(sql, pg)).not.toThrow()
      expect(() => formatSql(sql, ms)).not.toThrow()
    }
  })

  it('falls back to the raw message when the error is not recognised', () => {
    expect(toFormatError(new Error('Something else\nmore detail')).message).toBe('Something else')
  })
})

describe('formatSql: semantic preservation', () => {
  const preferenceVariants: Array<Partial<FormatPreferences>> = [
    {},
    { keywordCase: 'lower' },
    { indentation: 'tab', logicalOperator: 'after' },
    { indentation: '4', linesBetweenStatements: 2, caseDataTypes: false },
  ]

  const inputs = [
    ...FIXTURES.map((f) => ({ name: f.name, dialect: f.dialect, sql: f.sql })),
    ...QUERY_EXAMPLES.map((e) => ({ name: `example: ${e.title}`, dialect: e.dialect, sql: e.sql })),
  ]

  for (const input of inputs) {
    it(`only changes whitespace and case: ${input.name}`, () => {
      for (const variant of preferenceVariants) {
        const prefs = { ...DEFAULT_PREFERENCES, ...variant, dialect: input.dialect }
        const result = formatSql(input.sql, prefs)
        expect(result.ok, `failed for ${JSON.stringify(variant)}`).toBe(true)
        if (!result.ok) continue
        expect(result.warning).toBeUndefined()
        expect(canonicalize(result.output, input.dialect)).toBe(canonicalize(input.sql, input.dialect))
      }
    })
  }

  it('is idempotent: formatting formatted SQL changes nothing', () => {
    for (const input of inputs) {
      const prefs = { ...DEFAULT_PREFERENCES, dialect: input.dialect }
      const once = ok(input.sql, prefs)
      expect(ok(once, prefs)).toBe(once)
    }
  })

  it.each([
    ['oracle', "select q'!it's  ok!' x from dual"],
    ['mysql', String.raw`select "x\"y  z" from t # note`],
  ] as const)('does not warn about valid %s strings', (dialect, sql) => {
    const result = formatSql(sql, { ...DEFAULT_PREFERENCES, dialect })
    expect(result.ok && result.warning).toBeUndefined()
  })

  it('exposes the warning text used when content changes', () => {
    expect(CONTENT_CHANGED_WARNING).toMatch(/Review it/)
  })
})

describe('formatSql: documented library limitations', () => {
  // These tests pin down known sql-formatter behaviour that the README
  // documents. If an upgrade changes them, update the README too.
  it('cases identifiers that are also keywords like keywords', () => {
    expect(ok('select month from t', pg)).toBe('SELECT\n  MONTH\nFROM\n  t')
  })

  it('lays out T-SQL table hints as a WITH clause', () => {
    expect(ok('select a from t with (nolock)', ms)).toContain('WITH\n  (nolock)')
  })

  it('does not recognise the T-SQL OUTPUT clause', () => {
    expect(ok("update t set a = 1 output inserted.id where b = 2", ms)).toContain('a = 1 output inserted.id')
  })
})
