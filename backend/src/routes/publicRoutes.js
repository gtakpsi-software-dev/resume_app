const express = require('express');
const { checkLink, submitUpdate } = require('../controllers/alumniFormController');
const { publicStats } = require('../controllers/publicStatsController');
const { publicFormLimiter, publicStatsLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/stats', publicStatsLimiter, publicStats);
router.post('/alumni-update/check', publicFormLimiter, checkLink);
router.post('/alumni-update', publicFormLimiter, submitUpdate);

module.exports = router;
