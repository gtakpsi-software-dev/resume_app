const mongoose = require('mongoose');
const { User, Resume, Alumni, Star } = require('../models');
const { handle } = require('./alumniEditController');
const { httpError } = require('../utils/feedbackData');

const notFound = (kind) => httpError(404, kind === 'alum' ? 'Alum not found.' : 'Brother not found.');

const KINDS = {
  brother: {
    max: 50,
    allowed: (user) => user.role === 'pledge',
    denied: 'Only pledges can star brothers.',
    exists: async (id) => {
      const brother = await User.exists({ _id: id, role: { $in: ['brother', 'admin'] }, isActive: true });
      return Boolean(brother && (await Resume.exists({ owner: id, isActive: true, listed: { $ne: false } })));
    },
  },
  alum: {
    max: 200,
    allowed: () => true,
    denied: '',
    exists: (id) => Alumni.exists({ _id: id, archivedAt: null }),
  },
};

const kindOf = (req, value) => {
  const kind = KINDS[value] ? value : null;
  if (!kind) throw httpError(400, 'Unknown star type.');
  if (!KINDS[kind].allowed(req.user)) throw httpError(403, KINDS[kind].denied);
  return kind;
};

const targetOf = (kind, value) => {
  if (!mongoose.isObjectIdOrHexString(value)) throw notFound(kind);
  return new mongoose.Types.ObjectId(String(value));
};

const starredIds = async (userId, kind) => (await Star.distinct('target', { user: userId, kind })).map(String);

const listStars = handle('Loading stars', async (req, res) => {
  const kind = kindOf(req, req.query.kind);
  res.status(200).json({ error: false, data: { kind, ids: await starredIds(req.user.id, kind) } });
});

const addStar = handle('Starring', async (req, res) => {
  const kind = kindOf(req, req.params.kind);
  const target = targetOf(kind, req.params.targetId);
  if (!(await KINDS[kind].exists(target))) throw notFound(kind);
  const key = { user: req.user.id, kind, target };
  if (!(await Star.exists(key))) {
    const { max } = KINDS[kind];
    if ((await Star.countDocuments({ user: req.user.id, kind })) >= max) {
      throw httpError(409, `You can star up to ${max} ${kind === 'alum' ? 'alumni' : 'brothers'}. Unstar someone first.`);
    }
    await Star.updateOne(key, { $setOnInsert: key }, { upsert: true }).catch((error) => {
      if (error.code !== 11000) throw error;
    });
  }
  res.status(200).json({ error: false, data: { kind, id: String(target), starred: true } });
});

const removeStar = handle('Unstarring', async (req, res) => {
  const kind = kindOf(req, req.params.kind);
  const target = targetOf(kind, req.params.targetId);
  await Star.deleteOne({ user: req.user.id, kind, target });
  res.status(200).json({ error: false, data: { kind, id: String(target), starred: false } });
});

module.exports = { listStars, addStar, removeStar, starredIds, KINDS };
