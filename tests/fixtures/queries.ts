import type { DialectId } from '../../src/features/sql-formatter/dialects'

export interface Fixture {
  name: string
  dialect: DialectId
  sql: string
}

/** Representative inputs used by the semantic-preservation checks. */
export const FIXTURES: Fixture[] = [
  {
    name: 'joins with mixed case',
    dialect: 'postgresql',
    sql: `SeLeCt a.id, b.Name FROM accounts a LEFT JOIN billing b ON b.account_id = a.id WHERE a.active = true ORDER BY b.Name`,
  },
  {
    name: 'nested subqueries',
    dialect: 'postgresql',
    sql: `select * from (select id, (select max(x) from y where y.id = t.id) as mx from t where exists (select 1 from z where z.t_id = t.id)) sub where sub.mx > 10`,
  },
  {
    name: 'recursive CTE',
    dialect: 'postgresql',
    sql: `with recursive tree as (select id, parent_id, 1 as depth from nodes where parent_id is null union all select n.id, n.parent_id, t.depth + 1 from nodes n join tree t on n.parent_id = t.id) select * from tree order by depth`,
  },
  {
    name: 'case expression and comments',
    dialect: 'tsql',
    sql: `-- leading comment\nselect case when qty > 10 then 'bulk' /* tier */ else 'retail' end as tier, -- trailing\n sum(qty) from dbo.sales group by case when qty > 10 then 'bulk' else 'retail' end`,
  },
  {
    name: 'strings that look like SQL',
    dialect: 'postgresql',
    sql: `select 'SELECT  *  FROM   t; -- not a comment' as s, 'It''s' as q, E'line\\nbreak \\' quote' as e, "Mixed Case Column" from t`,
  },
  {
    name: 'dollar-quoted function body',
    dialect: 'postgresql',
    sql: `create function add_one(i int) returns int as $body$ begin   return i + 1;   end; $body$ language plpgsql;`,
  },
  {
    name: 'T-SQL brackets, variables and batches',
    dialect: 'tsql',
    sql: `declare @n int = 5;\nselect top (@n) [Order Id], [Customer]]Name] from [dbo].[Orders] where [Status] = N'open';\nGO\nexec dbo.Refresh @full = 1;\nGO 3`,
  },
  {
    name: 'insert, update and delete',
    dialect: 'tsql',
    sql: `insert into t (a, b) values (1, 'x'), (2, 'y'); update t set b = 'z' where a = 1; delete from t where a in (select a from old_t);`,
  },
]
