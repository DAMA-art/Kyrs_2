const express = require('express');
const securityController = require('../controllers/security.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const staff = ['admin', 'content_manager', 'billing', 'marketer'];

router.use(authenticate);

router.get('/access', authorize(...staff), securityController.getAccess);
router.put('/access', authorize('admin'), securityController.saveAccess);

router.get('/monitoring', authorize('admin'), securityController.listMetrics);
router.post('/monitoring', authorize('admin'), securityController.captureMetrics);

router.get('/keys', authorize('admin'), securityController.listKeys);
router.post('/keys', authorize('admin'), securityController.createKey);
router.post('/keys/:id/revoke', authorize('admin'), securityController.revokeKey);

router.get('/protection', authorize('admin'), securityController.listProtection);
router.post('/protection', authorize('admin'), securityController.saveProtection);

module.exports = router;
