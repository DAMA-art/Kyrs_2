const db = require('../config/db');

const getOverview = async () => {
  const [users, content, activeSubs, revenue, views] = await Promise.all([
    db.query(`SELECT COUNT(*) FROM users`),
    db.query(`SELECT COUNT(*) FROM content`),
    db.query(
      `SELECT COUNT(*) FROM subscriptions s
       JOIN subscription_statuses ss ON ss.status_id = s.status_id
       WHERE ss.status_code = 'active' AND s.end_date >= CURRENT_DATE`
    ),
    db.query(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM payments p
       JOIN payment_statuses ps ON ps.status_id = p.status_id
       WHERE ps.status_code = 'success'`
    ),
    db.query(`SELECT COALESCE(SUM(views_count), 0) AS total FROM watch_statistics`),
  ]);

  return {
    totalUsers: parseInt(users.rows[0].count),
    totalContent: parseInt(content.rows[0].count),
    activeSubscriptions: parseInt(activeSubs.rows[0].count),
    totalRevenue: parseFloat(revenue.rows[0].total),
    totalViews: parseInt(views.rows[0].total),
  };
};

const getContentStats = async () => {
  const result = await db.query(
    `SELECT 
       c.content_id, c.title,
       COALESCE(SUM(ws.views_count), 0) AS total_views,
       COALESCE(SUM(ws.unique_viewers), 0) AS unique_viewers,
       COUNT(DISTINCT r.review_id) AS reviews_count,
       ROUND(AVG(r.rating)::numeric, 2) AS avg_rating
     FROM content c
     LEFT JOIN watch_statistics ws ON ws.content_id = c.content_id
     LEFT JOIN reviews r ON r.content_id = c.content_id AND r.is_approved = TRUE
     GROUP BY c.content_id, c.title
     ORDER BY total_views DESC
     LIMIT 50`
  );

  return result.rows;
};

const getSubscriptionStats = async () => {
  const result = await db.query(
    `SELECT 
       ss.status_name,
       COUNT(*) AS count
     FROM subscriptions s
     JOIN subscription_statuses ss ON ss.status_id = s.status_id
     GROUP BY ss.status_name
     ORDER BY count DESC`
  );

  return result.rows;
};

const getRevenueStats = async ({ from, to } = {}) => {
  let where = `WHERE ps.status_code = 'success'`;
  const params = [];

  if (from) {
    params.push(from);
    where += ` AND p.paid_at >= $${params.length}`;
  }
  if (to) {
    params.push(to);
    where += ` AND p.paid_at <= $${params.length}`;
  }

  const result = await db.query(
    `SELECT 
       DATE(p.paid_at) AS date,
       COUNT(*) AS payments_count,
       SUM(p.amount) AS total_amount
     FROM payments p
     JOIN payment_statuses ps ON ps.status_id = p.status_id
     ${where}
     GROUP BY DATE(p.paid_at)
     ORDER BY date DESC
     LIMIT 90`,
    params
  );

  return result.rows;
};

module.exports = {
  getOverview,
  getContentStats,
  getSubscriptionStats,
  getRevenueStats,
};