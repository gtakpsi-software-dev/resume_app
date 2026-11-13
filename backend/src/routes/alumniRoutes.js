const express = require('express');
const { listAlumni } = require('../controllers/alumniController');
const { authenticate } = require('../middleware/auth');
const { searchLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/', authenticate, searchLimiter, listAlumni);

module.exports = router;
