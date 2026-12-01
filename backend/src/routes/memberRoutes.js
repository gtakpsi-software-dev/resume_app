const express = require('express');
const { getMember } = require('../controllers/memberController');
const { authenticate } = require('../middleware/auth');
const { lookupLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/:id', authenticate, lookupLimiter, getMember);

module.exports = router;
