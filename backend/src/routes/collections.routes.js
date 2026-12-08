const express = require('express');
const collectionsController = require('../controllers/collections.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'content_manager', 'marketer', 'viewer'),
  collectionsController.getCollections
);
router.post(
  '/',
  authorize('admin', 'content_manager', 'marketer'),
  collectionsController.createCollection
);
router.put(
  '/:id',
  authorize('admin', 'content_manager', 'marketer'),
  collectionsController.updateCollection
);
router.delete(
  '/:id',
  authorize('admin', 'content_manager', 'marketer'),
  collectionsController.deleteCollection
);

module.exports = router;
