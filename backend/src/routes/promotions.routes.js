const express = require('express');
const promotionsController = require('../controllers/promotions.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get(
  '/active',
  authorize('viewer', 'admin', 'billing', 'content_manager', 'marketer'),
  promotionsController.listActive
);
router.use(authorize('admin', 'billing'));

router.get('/', promotionsController.listPromotions);
router.post('/', promotionsController.savePromotion);
router.put('/:id', promotionsController.savePromotion);
router.delete('/:id', promotionsController.deletePromotion);

module.exports = router;
