const express = require('express');
const campaignsController = require('../controllers/campaigns.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin', 'marketer'));

router.get('/', campaignsController.getCampaigns);
router.post('/', campaignsController.createCampaign);
router.get('/:id/results', campaignsController.getResults);
router.post('/:id/results', campaignsController.addResult);
router.put('/:id', campaignsController.updateCampaign);
router.delete('/:id', campaignsController.deleteCampaign);

module.exports = router;
