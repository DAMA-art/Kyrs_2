const express = require('express');
const promocodesController = require('../controllers/promocodes.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post(
  '/check',
  authorize('admin', 'marketer', 'viewer', 'billing', 'content_manager'),
  promocodesController.checkPromocode
);

router.get(
  '/',
  authorize('admin', 'marketer'),
  promocodesController.getPromocodes
);

router.get(
  '/:id',
  authorize('admin', 'marketer'),
  promocodesController.getPromocodeById
);

router.post(
  '/',
  authorize('admin', 'marketer'),
  promocodesController.createPromocode
);

router.put(
  '/:id',
  authorize('admin', 'marketer'),
  promocodesController.updatePromocode
);

router.delete(
  '/:id',
  authorize('admin', 'marketer'),
  promocodesController.deletePromocode
);

module.exports = router;