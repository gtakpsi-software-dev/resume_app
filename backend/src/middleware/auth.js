const mongoose = require('mongoose');
const { User } = require('../models');
const { verifyToken } = require('../utils/jwt');

const RANK = { pledge: 1, brother: 2, admin: 3 };

const authenticate = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const decoded = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
  if (!decoded || !mongoose.isValidObjectId(decoded.id)) {
    return res.status(401).json({ error: true, message: 'Please sign in again.' });
  }

  try {
    const user = await User.findOne({ _id: decoded.id, isActive: true, password: { $exists: true } })
      .select('email role alumniEditor pledgeEd owner tokenVersion')
      .lean();
    if (!user || (decoded.v || 0) !== (user.tokenVersion || 0)) {
      return res.status(401).json({ error: true, message: 'Please sign in again.' });
    }
    req.user = {
      id: String(user._id),
      email: user.email,
      role: user.role,
      canEditAlumni: user.role === 'admin' || Boolean(user.alumniEditor),
      canPledgeEd: user.role === 'admin' || Boolean(user.pledgeEd),
      isOwner: user.role === 'admin' && Boolean(user.owner),
    };
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ error: true, message: 'Internal server error.' });
  }
};

const requireRole = (minimum) => {
  if (!RANK[minimum]) throw new Error(`Unknown role: ${minimum}`);
  return (req, res, next) => {
    if ((RANK[req.user?.role] || 0) < RANK[minimum]) {
      return res.status(403).json({ error: true, message: 'You do not have access to this.' });
    }
    next();
  };
};

const isAdmin = requireRole('admin');
const isBrother = requireRole('brother');

const isOwner = (req, res, next) => {
  if (!req.user?.isOwner) {
    return res.status(403).json({ error: true, message: 'Only owners can do this.' });
  }
  next();
};

const canEditAlumni = (req, res, next) => {
  if (!req.user?.canEditAlumni) {
    return res.status(403).json({ error: true, message: 'You do not have access to this.' });
  }
  next();
};

const canPledgeEd = (req, res, next) => {
  if (!req.user?.canPledgeEd) {
    return res.status(403).json({ error: true, message: 'You do not have access to this.' });
  }
  next();
};

module.exports = {
  canPledgeEd,
  authenticate,
  requireRole,
  isAdmin,
  isBrother,
  isOwner,
  canEditAlumni
};
