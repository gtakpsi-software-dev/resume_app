const mongoose = require('mongoose');
const { User, Resume } = require('../models');
const { canSeeMember, presentMember, isBrotherRole, viewLevel, hasGtid } = require('../utils/memberView');
const { currentTerm, isOpenNow } = require('../utils/memberTerm');

const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error(`${label} error:`, error);
    res.status(500).json({ error: true, message: `Error ${label.toLowerCase()}.` });
  }
};

const NOT_FOUND = { error: true, message: 'That member was not found.' };

const getMember = handle('Loading member', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json(NOT_FOUND);
  const member = await User.findById(req.params.id).lean();
  const now = new Date();
  if (!canSeeMember(req.user, member, now)) return res.status(404).json(NOT_FOUND);
  const resume = await Resume.findOne({ owner: member._id, isActive: true }).select('updatedAt listed').lean();
  const gtidOnFile = viewLevel(req.user, member) === 'private' && (await hasGtid(member._id));
  res.status(200).json({ error: false, data: presentMember(member, req.user, { resume, now, gtidOnFile }) });
});

const setOneOnOnes = handle('Saving 1:1 availability', async (req, res) => {
  if (!isBrotherRole(req.user.role)) {
    return res.status(403).json({ error: true, message: 'Only brothers take 1:1s with pledges.' });
  }
  if (typeof req.body.open !== 'boolean') return res.status(400).json({ error: true, message: 'Choose whether you are open to 1:1s.' });
  const update = req.body.open ? { $set: { oneOnOneOptIn: currentTerm() } } : { $unset: { oneOnOneOptIn: 1 } };
  const user = await User.findByIdAndUpdate(req.user.id, update, { new: true }).lean();
  res.status(200).json({ error: false, data: { openToOneOnOnes: isOpenNow(user) } });
});

module.exports = { getMember, setOneOnOnes };
