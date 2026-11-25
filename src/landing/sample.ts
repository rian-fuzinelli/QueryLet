/** The messy query on the tilted card in the hero. Display only. */
export const HERO_SQL = `select u.id,u.name,u.email,count(o.id) as orders
from users u
left join orders o on u.id = o.user_id
where u.status = 'active'
  and o.created_at >= '2024-01-01'
group by u.id,u.name,u.email
order by orders desc;`

/** What the playground starts with. A test checks it formats cleanly. */
export const PLAYGROUND_SQL = `select * from users where created_at >= '2024-01-01'
  and status = 'active'
order by created_at desc;`
