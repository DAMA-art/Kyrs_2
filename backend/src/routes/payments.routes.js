const express = require('express');
const paymentsController = require('../controllers/payments.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'billing'),
  paymentsController.getPayments
);

router.get(
  '/dictionaries',
  authorize('admin', 'billing'),
  paymentsController.getDictionaries
);

router.get(
  '/methods',
  authorize('viewer', 'admin', 'billing', 'content_manager', 'marketer'),
  paymentsController.listMethods
);

router.get(
  '/mine',
  authorize('viewer', 'admin', 'billing', 'content_manager', 'marketer'),
  (req, res, next) => {
    req.query.userId = req.user.id;
    req.query.limit = req.query.limit || 50;
    return paymentsController.getPayments(req, res, next);
  }
);

router.get(
  '/:id',
  authorize('admin', 'billing'),
  paymentsController.getPaymentById
);

router.post(
  '/',
  authorize('admin', 'billing'),
  paymentsController.createPayment
);

router.put(
  '/:id/status',
  authorize('admin', 'billing'),
  paymentsController.updatePaymentStatus
);

module.exports = router;