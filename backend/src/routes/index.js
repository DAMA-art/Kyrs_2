const express = require('express');
const authRoutes = require('./auth.routes');
const usersRoutes = require('./users.routes');
const contentRoutes = require('./content.routes');
const subscriptionsRoutes = require('./subscriptions.routes');
const paymentsRoutes = require('./payments.routes');
const promocodesRoutes = require('./promocodes.routes');
const statisticsRoutes = require('./statistics.routes');
const auditRoutes = require('./audit.routes');
const tariffsRoutes = require('./tariffs.routes');
const peopleRoutes = require('./people.routes');
const collectionsRoutes = require('./collections.routes');
const reviewsRoutes = require('./reviews.routes');
const favoritesRoutes = require('./favorites.routes');
const viewsRoutes = require('./views.routes');
const campaignsRoutes = require('./campaigns.routes');
const settingsRoutes = require('./settings.routes');
const archivesRoutes = require('./archives.routes');
const securityRoutes = require('./security.routes');
const financeRoutes = require('./finance.routes');
const promotionsRoutes = require('./promotions.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/content', contentRoutes);
router.use('/subscriptions', subscriptionsRoutes);
router.use('/payments', paymentsRoutes);
router.use('/promocodes', promocodesRoutes);
router.use('/statistics', statisticsRoutes);
router.use('/audit', auditRoutes);
router.use('/tariffs', tariffsRoutes);
router.use('/people', peopleRoutes);
router.use('/collections', collectionsRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/favorites', favoritesRoutes);
router.use('/views', viewsRoutes);
router.use('/campaigns', campaignsRoutes);
router.use('/settings', settingsRoutes);
router.use('/archives', archivesRoutes);
router.use('/security', securityRoutes);
router.use('/finance', financeRoutes);
router.use('/promotions', promotionsRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Online Cinema API is running',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;