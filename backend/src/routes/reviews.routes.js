const express = require('express');
const reviewsController = require('../controllers/reviews.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

const watchRoles = ['admin', 'content_manager', 'billing', 'viewer'];

router.use(authenticate);

router.get(
  '/content/:contentId',
  authorize(...watchRoles),
  reviewsController.listForContent
);
router.post(
  '/',
  authorize(...watchRoles),
  reviewsController.createReview
);

router.use(authorize('admin', 'content_manager'));

router.get('/', reviewsController.getReviews);
router.delete('/:id', reviewsController.deleteReview);

module.exports = router;
