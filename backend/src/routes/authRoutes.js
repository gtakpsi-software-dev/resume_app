const express = require('express');
const { startSignup, finishSignup, startReset, finishReset, login, logout, getCurrentUser } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/register/start', authLimiter, startSignup);
router.post('/register/finish', authLimiter, finishSignup);
router.post('/password/start', authLimiter, startReset);
router.post('/password/finish', authLimiter, finishReset);
router.post('/login', authLimiter, login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getCurrentUser);

module.exports = router;
