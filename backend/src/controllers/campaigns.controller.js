const db = require('../config/db');

const getCampaigns = async (req, res, next) => {
  try {
    const params = [];
    const conditions = [];
    if (req.query.status) {
      params.push(req.query.status);
      conditions.push(`c.status = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      conditions.push(`(c.name ILIKE $${params.length} OR COALESCE(c.channel, '') ILIKE $${params.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT
         c.*,
         COALESCE(SUM(r.clicks), 0) AS clicks,
         COALESCE(SUM(r.conversions), 0) AS conversions,
         COALESCE(SUM(r.new_users), 0) AS new_users,
         COALESCE(SUM(r.revenue), 0) AS revenue
       FROM marketing_campaigns c
       LEFT JOIN campaign_results r ON r.campaign_id = c.campaign_id
       ${where}
       GROUP BY c.campaign_id
       ORDER BY c.campaign_id`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const createCampaign = async (req, res, next) => {
  try {
    const { name, channel, budget, startDate, endDate, status } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Укажите название кампании' });
    }

    const result = await db.query(
      `INSERT INTO marketing_campaigns (name, channel, budget, start_date, end_date, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [name, channel || null, budget || null, startDate || null, endDate || null, status || 'draft', req.user.id]
    );

    res.status(201).json({ success: true, message: 'Кампания создана', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updateCampaign = async (req, res, next) => {
  try {
    const { name, channel, budget, startDate, endDate, status } = req.body;
    const result = await db.query(
      `UPDATE marketing_campaigns SET
         name = COALESCE($1, name),
         channel = COALESCE($2, channel),
         budget = COALESCE($3, budget),
         start_date = COALESCE($4, start_date),
         end_date = COALESCE($5, end_date),
         status = COALESCE($6, status)
       WHERE campaign_id = $7
       RETURNING *`,
      [name, channel, budget, startDate, endDate, status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Кампания не найдена' });
    }

    res.json({ success: true, message: 'Кампания обновлена', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteCampaign = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM marketing_campaigns WHERE campaign_id = $1 RETURNING campaign_id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Кампания не найдена' });
    }
    res.json({ success: true, message: 'Кампания удалена' });
  } catch (error) {
    next(error);
  }
};

const getResults = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT * FROM campaign_results WHERE campaign_id = $1 ORDER BY result_date DESC`,
      [req.params.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const addResult = async (req, res, next) => {
  try {
    const { resultDate, clicks, conversions, newUsers, revenue } = req.body;
    if (!resultDate) {
      return res.status(400).json({ success: false, message: 'Укажите дату результата' });
    }

    const result = await db.query(
      `INSERT INTO campaign_results (campaign_id, result_date, clicks, conversions, new_users, revenue)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        req.params.id,
        resultDate,
        clicks || 0,
        conversions || 0,
        newUsers || 0,
        revenue || 0,
      ]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  getResults,
  addResult,
};
