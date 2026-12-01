const express = require('express');
const { servePhoto } = require('../controllers/photoController');
const { photoViewLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/:fileId', photoViewLimiter, servePhoto);

module.exports = router;
