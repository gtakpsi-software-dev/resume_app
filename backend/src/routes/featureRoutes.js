const express = require('express');
const { authenticate, isOwner } = require('../middleware/auth');
const { editLimiter } = require('../middleware/rateLimit');
const { getFeatures, updateFeature } = require('../controllers/featureController');

const router = express.Router();

router.use(authenticate);
router.get('/', getFeatures);
router.patch('/:key', isOwner, editLimiter, updateFeature);

module.exports = router;
