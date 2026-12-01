const { User } = require('../models');
const { countListedAlumni } = require('./alumniController');
const { BROTHER_ROLES } = require('../utils/memberView');

const CACHE_MS = 10 * 60 * 1000;
let cached = null;

const loadStats = async () => {
  const [brothers, alumni] = await Promise.all([
    User.countDocuments({ isActive: true, role: { $in: BROTHER_ROLES } }),
    countListedAlumni(),
  ]);
  return { brothers, alumni };
};

const publicStats = async (req, res) => {
  try {
    if (!cached || Date.now() - cached.at > CACHE_MS) cached = { at: Date.now(), data: await loadStats() };
    res.set('Cache-Control', 'public, max-age=600');
    res.status(200).json({ error: false, data: cached.data });
  } catch (error) {
    console.error('Public stats error:', error);
    res.status(500).json({ error: true, message: 'Stats are unavailable.' });
  }
};

module.exports = { publicStats };
