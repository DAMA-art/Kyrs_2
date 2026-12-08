const express = require('express');
const financeController = require('../controllers/finance.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin', 'billing'));

router.get('/refunds', financeController.listRefunds);
router.post('/refunds', financeController.createRefund);
router.put('/refunds/:id', financeController.updateRefund);
router.get('/disputes', financeController.listDisputes);
router.post('/disputes', financeController.createDispute);
router.put('/disputes/:id', financeController.updateDispute);
router.get('/debts', financeController.listDebts);

module.exports = router;
