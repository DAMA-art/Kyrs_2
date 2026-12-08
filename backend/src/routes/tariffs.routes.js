const express = require('express');
const tariffsController = require('../controllers/tariffs.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin', 'billing', 'viewer', 'content_manager', 'marketer'), tariffsController.getTariffs);
router.post('/', authorize('admin', 'billing'), tariffsController.createTariff);
router.put('/:id', authorize('admin', 'billing'), tariffsController.updateTariff);
router.delete('/:id', authorize('admin', 'billing'), tariffsController.deleteTariff);

module.exports = router;
