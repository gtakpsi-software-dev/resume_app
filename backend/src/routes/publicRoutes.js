const express = require('express');
const { checkLink, submitUpdate } = require('../controllers/alumniFormController');
const { publicFormLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(publicFormLimiter);

router.post('/alumni-update/check', checkLink);
router.post('/alumni-update', submitUpdate);

module.exports = router;
