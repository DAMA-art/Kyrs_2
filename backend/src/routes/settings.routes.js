const express = require('express');
const settingsController = require('../controllers/settings.controller');
const { authenticate, authorizeGrant } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorizeGrant('backup'));

router.get('/copies', settingsController.getCopies);
router.post('/copies', settingsController.createCopy);
router.get('/backups', settingsController.listBackups);
router.post('/backups', settingsController.planBackup);
router.post('/imports', settingsController.importDatabase);

module.exports = router;
