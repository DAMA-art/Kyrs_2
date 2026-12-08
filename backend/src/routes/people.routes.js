const express = require('express');
const peopleController = require('../controllers/people.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin', 'content_manager'));

router.get('/', peopleController.getPeople);
router.post('/', peopleController.createPerson);
router.put('/:id', peopleController.updatePerson);
router.delete('/:id', peopleController.deletePerson);

module.exports = router;
