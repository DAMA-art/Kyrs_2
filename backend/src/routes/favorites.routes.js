const express = require('express');
const favoritesController = require('../controllers/favorites.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const watchRoles = ['admin', 'content_manager', 'billing', 'viewer'];

router.use(authenticate);
router.use(authorize(...watchRoles));

router.get('/', favoritesController.getFavorites);
router.get('/:contentId', favoritesController.getFavoriteStatus);
router.post('/:contentId', favoritesController.addFavorite);
router.delete('/:contentId', favoritesController.removeFavorite);

module.exports = router;
