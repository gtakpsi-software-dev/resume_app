const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: true, message: 'Too many attempts. Try again in a few minutes.' },
});

const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { error: true, message: 'Too many searches. Wait a moment and try again.' },
});

const perUser = (limit, message) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.user.id,
    message: { error: true, message },
  });

const editLimiter = perUser(60, 'Too many changes at once. Wait a moment and try again.');
const exportLimiter = perUser(5, 'Too many exports. Wait a minute and try again.');
const lookupLimiter = perUser(120, 'Too many lookups. Wait a moment and try again.');

const profileUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { error: true, message: 'Too many uploads. Try again in an hour.' },
});

const photoUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { error: true, message: 'Too many photo changes. Try again in an hour.' },
});

const photoViewLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: true, message: 'Too many requests. Wait a moment and try again.' },
});

const publicFormLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: true, message: 'Too many tries from this network. Try again in an hour.' },
});

const correctionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { error: true, message: 'Too many corrections at once. Try again in an hour.' },
});

const jobLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: true, message: 'Too many requests.' },
});

const publicStatsLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: true, message: 'Too many requests from this network. Try again in an hour.' },
});

const memberUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { error: true, message: 'Too many uploads. Try again in an hour.' },
});

module.exports = {
  authLimiter,
  searchLimiter,
  editLimiter,
  lookupLimiter,
  exportLimiter,
  publicFormLimiter,
  publicStatsLimiter,
  profileUploadLimiter,
  memberUploadLimiter,
  photoUploadLimiter,
  photoViewLimiter,
  jobLimiter,
  correctionLimiter,
};
