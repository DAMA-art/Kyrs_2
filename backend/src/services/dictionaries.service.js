const db = require('../config/db');

const getContentDictionaries = async () => {
  const [types, statuses, genres, countries, ageRatings] = await Promise.all([
    db.query('SELECT * FROM content_types ORDER BY type_id'),
    db.query('SELECT * FROM content_statuses ORDER BY status_id'),
    db.query('SELECT * FROM genres ORDER BY genre_name'),
    db.query('SELECT * FROM countries ORDER BY country_name'),
    db.query('SELECT * FROM age_ratings ORDER BY rating_id'),
  ]);

  return {
    types: types.rows,
    statuses: statuses.rows,
    genres: genres.rows,
    countries: countries.rows,
    ageRatings: ageRatings.rows,
  };
};

const getPaymentDictionaries = async () => {
  const [methods, statuses] = await Promise.all([
    db.query('SELECT * FROM payment_methods ORDER BY method_id'),
    db.query('SELECT * FROM payment_statuses ORDER BY status_id'),
  ]);

  return {
    methods: methods.rows,
    statuses: statuses.rows,
  };
};

const getSubscriptionDictionaries = async () => {
  const [plans, statuses] = await Promise.all([
    db.query('SELECT * FROM tariff_plans WHERE is_active = TRUE ORDER BY plan_id'),
    db.query('SELECT * FROM subscription_statuses ORDER BY status_id'),
  ]);

  return {
    plans: plans.rows,
    statuses: statuses.rows,
  };
};

module.exports = {
  getContentDictionaries,
  getPaymentDictionaries,
  getSubscriptionDictionaries,
};