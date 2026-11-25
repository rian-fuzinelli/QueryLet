/** The before/after pair on the project page. A test checks AFTER is the formatter's real output. */
export const SAMPLE_BEFORE = `select c.name, count(o.id) as orders, sum(o.total) as revenue from customers c left join orders o on o.customer_id = c.id where c.country = 'BR' and o.created_at >= '2026-01-01' group by c.name having count(o.id) > 3 order by revenue desc limit 10;`

export const SAMPLE_AFTER = `SELECT
  c.name,
  count(o.id) AS orders,
  sum(o.total) AS revenue
FROM
  customers c
  LEFT JOIN orders o ON o.customer_id = c.id
WHERE
  c.country = 'BR'
  AND o.created_at >= '2026-01-01'
GROUP BY
  c.name
HAVING
  count(o.id) > 3
ORDER BY
  revenue DESC
LIMIT
  10;`
