const express = require('express');
const { authenticate } = require('../middleware/auth');
const { home } = require('../controllers/dashboardController');

const router = express.Router();

router.get('/', authenticate, home);

module.exports = router;
