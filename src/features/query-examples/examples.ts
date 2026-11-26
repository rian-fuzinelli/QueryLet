import type { DialectId } from '../sql-formatter/dialects'

export interface QueryExample {
  id: string
  title: string
  /** Loading an example switches to this dialect, since some use dialect-only syntax. */
  dialect: DialectId
  sql: string
}

/**
 * Deliberately unformatted, the way queries usually arrive: copied from logs,
 * ORMs or chat messages.
 */
export const QUERY_EXAMPLES: QueryExample[] = [
  {
    id: 'joins',
    title: 'SELECT with multiple joins',
    dialect: 'postgresql',
    sql: `select o.id, o.created_at, c.name as customer, p.title as product, oi.quantity * oi.unit_price as line_total from orders o inner join customers c on c.id = o.customer_id inner join order_items oi on oi.order_id = o.id left join products p on p.id = oi.product_id left outer join shipments s on s.order_id = o.id and s.status <> 'cancelled' where o.created_at >= '2026-01-01' and (c.country = 'BR' or c.country = 'PT') order by o.created_at desc, line_total desc limit 50;`,
  },
  {
    id: 'cte',
    title: 'CTE with nested query',
    dialect: 'postgresql',
    sql: `with monthly as (select date_trunc('month', created_at) as period, customer_id, sum(total) as revenue from orders where status = 'paid' group by 1, 2), ranked as (select period, customer_id, revenue, rank() over (partition by period order by revenue desc) as position from monthly) select r.period, c.name, r.revenue from ranked r join customers c on c.id = r.customer_id where r.position <= 3 and r.customer_id in (select customer_id from subscriptions where cancelled_at is null) order by r.period, r.position;`,
  },
  {
    id: 'aggregation',
    title: 'GROUP BY with HAVING',
    dialect: 'postgresql',
    sql: `select p.category, count(*) as orders, count(distinct o.customer_id) as customers, round(avg(oi.unit_price), 2) as avg_price, sum(case when o.status = 'refunded' then 1 else 0 end) as refunds from order_items oi join orders o on o.id = oi.order_id join products p on p.id = oi.product_id where o.created_at between '2026-01-01' and '2026-06-30' group by p.category having count(*) > 100 and sum(case when o.status = 'refunded' then 1 else 0 end) < 10 order by orders desc;`,
  },
  {
    id: 'insert',
    title: 'INSERT with multiple rows',
    dialect: 'tsql',
    sql: `insert into dbo.Customers (Name, Email, Country, CreatedAt) values (N'Ana Souza', 'ana@example.com', 'BR', sysutcdatetime()), (N'João Lima', 'joao@example.com', 'BR', sysutcdatetime()), (N'Grace O''Neil', 'grace@example.com', 'IE', sysutcdatetime());`,
  },
  {
    id: 'update',
    title: 'UPDATE with conditions',
    dialect: 'postgresql',
    sql: `update subscriptions set status = 'past_due', updated_at = now() where status = 'active' and renews_at < now() - interval '3 days' and not exists (select 1 from payments p where p.subscription_id = subscriptions.id and p.paid_at > subscriptions.renews_at - interval '1 day') returning id, customer_id;`,
  },
  {
    id: 'postgresql',
    title: 'PostgreSQL: JSONB, arrays and upsert',
    dialect: 'postgresql',
    sql: `-- Upsert a profile and read it back
insert into profiles (user_id, settings, tags) values ($1, '{"theme": "dark"}'::jsonb, array['beta','early']) on conflict (user_id) do update set settings = profiles.settings || excluded.settings, tags = array(select distinct unnest(profiles.tags || excluded.tags)) returning user_id;
select user_id, settings->>'theme' as theme, tags from profiles where settings @> '{"theme": "dark"}' and 'beta' = any(tags) and created_at > now() - interval '30 days';`,
  },
  {
    id: 'tsql',
    title: 'T-SQL: TOP, variables and batches',
    dialect: 'tsql',
    sql: `declare @since datetime2 = dateadd(day, -7, sysutcdatetime());
select top (20) o.[OrderId], c.[Display Name], o.Total, isnull(s.Carrier, N'Pending') as Carrier from dbo.Orders o with (nolock) join dbo.Customers c on c.CustomerId = o.CustomerId outer apply (select top 1 Carrier from dbo.Shipments where OrderId = o.OrderId order by ShippedAt desc) s where o.CreatedAt >= @since order by o.Total desc;
GO
update dbo.Orders set Status = 'archived' output inserted.OrderId where CreatedAt < dateadd(year, -2, sysutcdatetime());
GO`,
  },
  {
    id: 'mysql',
    title: 'MySQL upsert with backticks',
    dialect: 'mysql',
    sql: `insert into \`order items\` (\`order_id\`,\`sku\`,\`qty\`) values (1,'A-100',2),(1,'B-200',1) on duplicate key update \`qty\`=\`qty\`+values(\`qty\`); # restock check
select \`sku\`,sum(\`qty\`) as total from \`order items\` group by \`sku\` having total>1 limit 10;`,
  },
  {
    id: 'sqlite',
    title: 'SQLite window function',
    dialect: 'sqlite',
    sql: "select id,name,score,rank() over (partition by team order by score desc) as pos from players where score is not null order by team,pos;",
  },
  {
    id: 'oracle',
    title: 'Oracle hierarchical query',
    dialect: 'oracle',
    sql: "select employee_id,last_name,level from employees start with manager_id is null connect by prior employee_id=manager_id order siblings by last_name fetch first 20 rows only;",
  },
]
