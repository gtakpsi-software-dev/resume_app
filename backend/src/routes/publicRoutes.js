const express = require('express');
const { checkLink, submitUpdate } = require('../controllers/alumniFormController');
const { publicStats } = require('../controllers/publicStatsController');
const { publicFormLimiter, publicStatsLimiter } = require('../middleware/rateLimit');
const { requireFeature } = require('../utils/features');

const linksOn = requireFeature('alumniUpdateLinks', "Update links are paused right now. Ask the VP of Alumni Relations.");

const router = express.Router();

router.get('/stats', publicStatsLimiter, publicStats);
router.post('/alumni-update/check', publicFormLimiter, linksOn, checkLink);
router.post('/alumni-update', publicFormLimiter, linksOn, submitUpdate);

module.exports = router;
