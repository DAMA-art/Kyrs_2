const express = require('express');
const auditController = require('../controllers/audit.controller');
const { authenticate, authorizeGrant } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorizeGrant('audit'));

router.get('/', auditController.getAuditLogs);
router.get('/activity', auditController.getActivity);
router.get('/:id', auditController.getAuditLogById);

module.exports = router;