const express = require('express');
const usersController = require('../controllers/users.controller');
const { authenticate, authorize, authorizeGrant } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeGrant('users', 'billing'),
  usersController.getUsers
);

router.get(
  '/roles',
  authorizeGrant('users'),
  usersController.getRoles
);

router.post(
  '/',
  authorize('admin'),
  usersController.createUser
);

router.get(
  '/:id',
  authorize('admin', 'billing'),
  usersController.getUserById
);

router.put(
  '/:id',
  authorize('admin'),
  usersController.updateUser
);

router.delete(
  '/:id',
  authorize('admin'),
  usersController.deleteUser
);

router.post(
  '/:id/roles',
  authorize('admin'),
  usersController.assignRole
);

router.delete(
  '/:id/roles/:roleId',
  authorize('admin'),
  usersController.removeRole
);

module.exports = router;