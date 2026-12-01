const crypto = require('crypto');
const express = require('express');
const { runCleanup } = require('../jobs/cleanup');
const { jobLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

const requireJobSecret = (req, res, next) => {
  const secret = process.env.JOB_SECRET;
  if (!secret) return res.status(404).json({ error: true, message: 'Not found' });
  const given = req.get('x-job-secret') || '';
  if (!crypto.timingSafeEqual(digest(given), digest(secret))) {
    return res.status(401).json({ error: true, message: 'Unauthorized' });
  }
  return next();
};

router.use(jobLimiter, requireJobSecret);

router.post('/cleanup', async (req, res, next) => {
  try {
    res.json({ success: true, data: await runCleanup() });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
