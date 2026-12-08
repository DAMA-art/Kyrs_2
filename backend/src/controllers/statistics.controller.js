const db = require('../config/db');

const getOverview = async (req, res, next) => {
  try {
    const [users, content, activeSubs, revenue, views] = await Promise.all([
      db.query(`SELECT COUNT(*) FROM users`),
      db.query(`SELECT COUNT(*) FROM content`),
      db.query(
        `SELECT COUNT(*) FROM subscriptions s
         JOIN sub_statuses ss ON ss.status_id = s.status_id
         WHERE ss.status_code = 'active' AND s.end_date >= CURRENT_DATE`
      ),
      db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM payments p
         JOIN payment_statuses ps ON ps.status_id = p.status_id
         WHERE ps.status_code = 'paid'`
      ),
      db.query(`SELECT COALESCE(SUM(views_count), 0) AS total FROM watch_statistics`),
    ]);

    res.json({
      success: true,
      data: {
        totalUsers: parseInt(users.rows[0].count),
        totalContent: parseInt(content.rows[0].count),
        activeSubscriptions: parseInt(activeSubs.rows[0].count),
        totalRevenue: parseFloat(revenue.rows[0].total),
        totalViews: parseInt(views.rows[0].total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getContentStats = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT 
         c.content_id, c.title,
         COALESCE(SUM(ws.views_count), 0) AS total_views,
         (SELECT COUNT(DISTINCT vh.user_id) FROM view_history vh WHERE vh.content_id = c.content_id) AS unique_viewers,
         COUNT(DISTINCT r.review_id) AS reviews_count,
         ROUND(AVG(r.rating)::numeric, 2) AS avg_rating
       FROM content c
       LEFT JOIN watch_statistics ws ON ws.content_id = c.content_id
       LEFT JOIN reviews r ON r.content_id = c.content_id
       GROUP BY c.content_id, c.title
       ORDER BY total_views DESC
       LIMIT 50`
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const getSubscriptionStats = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT 
         ss.status_name,
         COUNT(*) AS count
       FROM subscriptions s
       JOIN sub_statuses ss ON ss.status_id = s.status_id
       GROUP BY ss.status_name
       ORDER BY count DESC`
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const getRevenueStats = async (req, res, next) => {
  try {
    const { from, to } = req.query;

    let where = `WHERE ps.status_code = 'paid'`;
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

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const getFinanceReport = async (req, res, next) => {
  try {
    const payments = await db.query(
      `SELECT
         COUNT(*) FILTER (WHERE ps.status_code = 'paid')::int AS paid_count,
         COUNT(*)::int AS payments_count,
         COALESCE(SUM(p.amount) FILTER (WHERE ps.status_code = 'paid'), 0) AS paid_sum
       FROM payments p
       JOIN payment_statuses ps ON ps.status_id = p.status_id`
    );
    const people = await db.query(
      `SELECT
         (SELECT COUNT(DISTINCT user_id) FROM subscriptions)::int AS subscribers,
         (SELECT COUNT(DISTINCT p.user_id)
          FROM payments p
          JOIN payment_statuses ps ON ps.status_id = p.status_id
          WHERE ps.status_code = 'paid')::int AS payers`
    );
    const tariffs = await db.query(
      `SELECT
         tp.plan_id, tp.plan_name, tp.price, tp.period_type,
         COUNT(DISTINCT s.subscription_id) FILTER (WHERE ss.status_code = 'active')::int AS active_count,
         COALESCE(SUM(p.amount) FILTER (WHERE ps.status_code = 'paid'), 0) AS revenue
       FROM tariff_plans tp
       LEFT JOIN subscriptions s ON s.plan_id = tp.plan_id
       LEFT JOIN sub_statuses ss ON ss.status_id = s.status_id
       LEFT JOIN payments p ON p.subscription_id = s.subscription_id
       LEFT JOIN payment_statuses ps ON ps.status_id = p.status_id
       GROUP BY tp.plan_id
       ORDER BY revenue DESC, tp.plan_id`
    );
    const paidCount = payments.rows[0].paid_count;
    const paidSum = Number(payments.rows[0].paid_sum);
    const subscribers = people.rows[0].subscribers;
    res.json({
      success: true,
      data: {
        averageCheck: paidCount ? paidSum / paidCount : 0,
        paymentConversion: payments.rows[0].payments_count
          ? (paidCount / payments.rows[0].payments_count) * 100
          : 0,
        payerConversion: subscribers ? (people.rows[0].payers / subscribers) * 100 : 0,
        paidCount,
        paymentsCount: payments.rows[0].payments_count,
        tariffs: tariffs.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAudience = async (req, res, next) => {
  try {
    const [genres, ages, countries, registrations, channels] = await Promise.all([
      db.query(
        `SELECT g.genre_name, COALESCE(SUM(ws.views_count), 0)::int AS views
         FROM genres g
         LEFT JOIN content_genres cg ON cg.genre_id = g.genre_id
         LEFT JOIN watch_statistics ws ON ws.content_id = cg.content_id
         GROUP BY g.genre_id, g.genre_name
         ORDER BY views DESC, g.genre_name`
      ),
      db.query(
        `SELECT ar.rating_code, COALESCE(SUM(ws.views_count), 0)::int AS views
         FROM age_ratings ar
         LEFT JOIN content c ON c.age_rating_id = ar.rating_id
         LEFT JOIN watch_statistics ws ON ws.content_id = c.content_id
         GROUP BY ar.rating_id, ar.rating_code
         ORDER BY views DESC, ar.rating_code`
      ),
      db.query(
        `SELECT co.country_name, COALESCE(SUM(ws.views_count), 0)::int AS views
         FROM countries co
         LEFT JOIN content c ON c.country_id = co.country_id
         LEFT JOIN watch_statistics ws ON ws.content_id = c.content_id
         GROUP BY co.country_id, co.country_name
         ORDER BY views DESC, co.country_name
         LIMIT 12`
      ),
      db.query(
        `SELECT DATE(created_at) AS date, COUNT(*)::int AS count
         FROM users
         WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
         GROUP BY DATE(created_at)
         ORDER BY date`
      ),
      db.query(
        `SELECT
           COALESCE(NULLIF(c.channel, ''), 'Без канала') AS channel,
           COALESCE(SUM(r.clicks), 0)::int AS clicks,
           COALESCE(SUM(r.conversions), 0)::int AS conversions,
           COALESCE(SUM(r.new_users), 0)::int AS new_users,
           COALESCE(SUM(r.revenue), 0) AS revenue
         FROM marketing_campaigns c
         LEFT JOIN campaign_results r ON r.campaign_id = c.campaign_id
         GROUP BY COALESCE(NULLIF(c.channel, ''), 'Без канала')
         ORDER BY clicks DESC, channel`
      ),
    ]);
    res.json({
      success: true,
      data: {
        genres: genres.rows,
        ages: ages.rows,
        countries: countries.rows,
        registrations: registrations.rows,
        channels: channels.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOverview,
  getContentStats,
  getSubscriptionStats,
  getRevenueStats,
  getFinanceReport,
  getAudience,
};