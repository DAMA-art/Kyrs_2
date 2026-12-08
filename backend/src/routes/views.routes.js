const express = require('express');
const viewsController = require('../controllers/views.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const roles = ['viewer', 'admin', 'content_manager', 'billing', 'marketer'];

router.use(authenticate);
router.get('/', authorize(...roles), viewsController.listMine);
router.get('/continue', authorize(...roles), viewsController.continueWatching);
router.post('/', authorize(...roles), viewsController.saveProgress);

module.exports = router;
