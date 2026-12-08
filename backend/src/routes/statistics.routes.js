const express = require('express');
const statisticsController = require('../controllers/statistics.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get(
  '/overview',
  authorize('admin', 'marketer', 'billing', 'content_manager'),
  statisticsController.getOverview
);

router.get(
  '/content',
  authorize('admin', 'content_manager', 'marketer'),
  statisticsController.getContentStats
);

router.get(
  '/subscriptions',
  authorize('admin', 'billing'),
  statisticsController.getSubscriptionStats
);

router.get(
  '/revenue',
  authorize('admin', 'billing'),
  statisticsController.getRevenueStats
);

router.get(
  '/finance',
  authorize('admin', 'billing'),
  statisticsController.getFinanceReport
);

router.get(
  '/audience',
  authorize('admin', 'marketer', 'content_manager'),
  statisticsController.getAudience
);

module.exports = router;