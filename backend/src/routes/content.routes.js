const express = require('express');
const contentController = require('../controllers/content.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/dictionaries',
  authenticate,
  contentController.getDictionaries
);

router.get(
  '/',
  authenticate,
  authorize('admin', 'content_manager', 'marketer', 'billing', 'viewer'),
  contentController.getContentList
);

router.get(
  '/recommendations',
  authenticate,
  authorize('admin', 'content_manager', 'marketer', 'billing', 'viewer'),
  contentController.getRecommendations
);

router.get(
  '/:id',
  authenticate,
  authorize('admin', 'content_manager', 'marketer', 'billing', 'viewer'),
  contentController.getContentById
);

router.post(
  '/',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.createContent
);

router.put(
  '/:id',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.updateContent
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.deleteContent
);

router.post(
  '/:id/seasons',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.addSeason
);

router.delete(
  '/seasons/:seasonId',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.deleteSeason
);

router.post(
  '/seasons/:seasonId/episodes',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.addEpisode
);

router.delete(
  '/episodes/:episodeId',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.deleteEpisode
);

router.post(
  '/:id/media',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.addMedia
);

router.delete(
  '/media/:assetId',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.deleteMedia
);

router.post(
  '/:id/people',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.addPersonToContent
);

router.delete(
  '/:id/people/:personId/:roleType',
  authenticate,
  authorize('admin', 'content_manager'),
  contentController.removePersonFromContent
);

module.exports = router;