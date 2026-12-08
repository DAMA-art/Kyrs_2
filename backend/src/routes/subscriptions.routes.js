const express = require('express');
const subscriptionsController = require('../controllers/subscriptions.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'billing'),
  subscriptionsController.getSubscriptions
);

router.get(
  '/dictionaries',
  authorize('admin', 'billing'),
  subscriptionsController.getDictionaries
);

router.get(
  '/mine',
  authorize('viewer', 'admin', 'billing', 'content_manager', 'marketer'),
  subscriptionsController.getMySubscriptions
);

router.get(
  '/user/:userId',
  authorize('admin', 'billing'),
  subscriptionsController.getUserSubscriptions
);

router.get(
  '/:id',
  authorize('admin', 'billing'),
  subscriptionsController.getSubscriptionById
);

router.post(
  '/checkout',
  authorize('viewer', 'admin', 'billing', 'content_manager'),
  subscriptionsController.checkout
);

router.post(
  '/',
  authorize('admin', 'billing'),
  subscriptionsController.createSubscription
);

router.put(
  '/:id/cancel',
  authorize('admin', 'billing', 'viewer', 'content_manager'),
  subscriptionsController.cancelSubscription
);

module.exports = router;