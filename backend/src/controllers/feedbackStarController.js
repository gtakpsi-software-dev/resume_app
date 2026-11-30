const mongoose = require('mongoose');
const { User, Resume, BrotherStar } = require('../models');
const { handle } = require('./alumniEditController');
const { httpError } = require('../utils/feedbackData');

const MAX_STARS = 50;
const BROTHER_ROLES = ['brother', 'admin'];

const requirePledge = (req) => {
  if (req.user.role !== 'pledge') throw httpError(403, 'Only pledges can star brothers.');
};

const loadBrother = async (id) => {
  if (!mongoose.isObjectIdOrHexString(id)) throw httpError(404, 'Brother not found.');
  const brother = await User.exists({ _id: id, role: { $in: BROTHER_ROLES }, isActive: true });
  const listed = brother && (await Resume.exists({ owner: id, isActive: true, listed: { $ne: false } }));
  if (!listed) throw httpError(404, 'Brother not found.');
  return brother._id;
};

const listStars = handle('Loading stars', async (req, res) => {
  requirePledge(req);
  const ids = await BrotherStar.distinct('brother', { pledge: req.user.id });
  res.status(200).json({ error: false, data: { ids: ids.map(String) } });
});

const addStar = handle('Starring brother', async (req, res) => {
  requirePledge(req);
  const brother = await loadBrother(req.params.brotherId);
  const key = { pledge: req.user.id, brother };
  if (!(await BrotherStar.exists(key))) {
    if ((await BrotherStar.countDocuments({ pledge: req.user.id })) >= MAX_STARS) {
      throw httpError(409, `You can star up to ${MAX_STARS} brothers. Unstar someone first.`);
    }
    await BrotherStar.updateOne(key, { $setOnInsert: key }, { upsert: true });
  }
  res.status(200).json({ error: false, data: { id: String(brother), starred: true } });
});

const removeStar = handle('Unstarring brother', async (req, res) => {
  requirePledge(req);
  if (!mongoose.isObjectIdOrHexString(req.params.brotherId)) throw httpError(404, 'Brother not found.');
  await BrotherStar.deleteOne({ pledge: req.user.id, brother: req.params.brotherId });
  res.status(200).json({ error: false, data: { id: req.params.brotherId, starred: false } });
});

module.exports = { listStars, addStar, removeStar, MAX_STARS };
