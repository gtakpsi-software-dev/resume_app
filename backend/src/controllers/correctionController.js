const mongoose = require('mongoose');
const { User, Correction } = require('../models');
const { BY_KEY, getPath, display, cleanValue } = require('../utils/directoryFields');
const { applyFields } = require('../utils/directoryWrite');

const PROPOSED_MAX = 300;
const NOTE_MAX = 500;
const REASON_MAX = 300;
const MAX_PENDING = 10;
const OWN_LIMIT = 30;

const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error(`${label} error:`, error);
    res.status(500).json({ error: true, message: `Error ${label.toLowerCase()}.` });
  }
};

const textOf = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

const present = (correction) => ({
  id: String(correction._id),
  field: correction.field,
  label: BY_KEY.get(correction.field)?.label || correction.field,
  current: correction.current,
  proposed: correction.proposed,
  applied: correction.applied,
  note: correction.note,
  status: correction.status,
  reason: correction.reason,
  createdAt: correction.createdAt,
  decidedAt: correction.decidedAt || null,
  copiedAt: correction.copiedAt || null,
  ...(correction.user?.firstName && {
    member: {
      id: String(correction.user._id),
      name: `${correction.user.firstName} ${correction.user.lastName}`,
      email: correction.user.email,
    },
  }),
});

const listOwn = handle('Loading corrections', async (req, res) => {
  const corrections = await Correction.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(OWN_LIMIT).lean();
  res.status(200).json({ error: false, data: corrections.map(present) });
});

const createOwn = handle('Sending correction', async (req, res) => {
  const f = BY_KEY.get(req.body.field);
  if (!f || !f.correctable) return res.status(400).json({ error: true, message: 'Choose what needs fixing.' });
  const proposed = textOf(req.body.proposed, PROPOSED_MAX);
  const note = textOf(req.body.note, NOTE_MAX);
  if (!proposed && !note) return res.status(400).json({ error: true, message: 'Say what it should be.' });

  const pending = await Correction.countDocuments({ user: req.user.id, status: 'pending' });
  if (pending >= MAX_PENDING) {
    return res.status(429).json({ error: true, message: 'You have a lot of corrections waiting already. Give an admin time to look at them.' });
  }
  const user = await User.findById(req.user.id).lean();
  if (!user) return res.status(404).json({ error: true, message: 'Your account was not found.' });

  const correction = await Correction.create({
    user: user._id,
    field: f.key,
    current: display(f, getPath(user, f.path)),
    proposed,
    note,
  });
  res.status(201).json({ error: false, data: present(correction) });
});

const VIEWS = {
  pending: { filter: { status: 'pending' }, sort: { createdAt: 1 } },
  copy: { filter: { status: 'approved', copiedAt: null }, sort: { decidedAt: 1 } },
};

const listAll = handle('Loading corrections', async (req, res) => {
  const view = typeof req.query.view === 'string' && Object.hasOwn(VIEWS, req.query.view) ? req.query.view : 'pending';
  const [corrections, pending, copy] = await Promise.all([
    Correction.find(VIEWS[view].filter).sort(VIEWS[view].sort).limit(200).populate('user', 'firstName lastName email').lean(),
    Correction.countDocuments(VIEWS.pending.filter),
    Correction.countDocuments(VIEWS.copy.filter),
  ]);
  res.status(200).json({ error: false, data: { view, counts: { pending, copy }, items: corrections.map(present) } });
});

const findCorrection = (id) => (mongoose.isObjectIdOrHexString(id) ? Correction.findById(id).lean() : null);

const approve = handle('Approving correction', async (req, res) => {
  const correction = await findCorrection(req.params.id);
  if (!correction) return res.status(404).json({ error: true, message: 'Correction not found.' });
  if (correction.status !== 'pending') return res.status(409).json({ error: true, message: 'That correction was already handled.' });

  const raw = typeof req.body.value === 'string' ? req.body.value : correction.proposed;
  if (!raw.trim() && req.body.clear !== true) {
    return res.status(400).json({ error: true, message: 'There is no new value. Type one, or confirm you want the field cleared.' });
  }
  const { value, problem } = cleanValue(correction.field, raw);
  if (problem) return res.status(400).json({ error: true, message: `${problem} Edit the value and approve again.` });

  const user = await User.findById(correction.user).lean();
  if (!user) return res.status(404).json({ error: true, message: 'That member is no longer on People.' });

  const f = BY_KEY.get(correction.field);
  const claimed = await Correction.findOneAndUpdate(
    { _id: correction._id, status: 'pending' },
    { $set: { status: 'approved', applied: display(f, value), decidedBy: req.user.id, decidedAt: new Date() } },
    { new: true }
  );
  if (!claimed) return res.status(409).json({ error: true, message: 'That correction was already handled.' });

  try {
    await applyFields(user, { [f.key]: value }, { lock: [f.key] });
  } catch (error) {
    await Correction.updateOne({ _id: correction._id }, { $set: { status: 'pending' }, $unset: { decidedBy: 1, decidedAt: 1, applied: 1 } });
    throw error;
  }
  res.status(200).json({ error: false, data: present(claimed) });
});

const reject = handle('Rejecting correction', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Correction not found.' });
  const updated = await Correction.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: { status: 'rejected', reason: textOf(req.body.reason, REASON_MAX), decidedBy: req.user.id, decidedAt: new Date() } },
    { new: true }
  );
  if (!updated) return res.status(409).json({ error: true, message: 'That correction was already handled.' });
  res.status(200).json({ error: false, data: present(updated) });
});

const markCopied = handle('Updating correction', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Correction not found.' });
  const updated = await Correction.findOneAndUpdate(
    { _id: req.params.id, status: 'approved' },
    { $set: { copiedAt: new Date() } },
    { new: true }
  );
  if (!updated) return res.status(404).json({ error: true, message: 'Only approved corrections can be marked as copied.' });
  res.status(200).json({ error: false, data: present(updated) });
});

module.exports = { listOwn, createOwn, listAll, approve, reject, markCopied };
