const express = require('express');
const archivesController = require('../controllers/archives.controller');
const { authenticate, authorizeGrant } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorizeGrant('backup'));

router.get('/', archivesController.getArchives);
router.post('/rules', archivesController.saveRule);
router.get('/:id/download', archivesController.downloadRule);

module.exports = router;
