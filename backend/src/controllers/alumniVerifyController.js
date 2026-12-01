const mongoose = require('mongoose');
const { Alumni, AlumniChange } = require('../models');
const { actor, handle, httpError, inTransaction, saveAlumChanges } = require('./alumniEditController');
const { cleanFields, changedKeys, INDUSTRIES } = require('../utils/alumniEdit');
const { refreshAlumEmbedding } = require('../utils/alumniEmbedding');

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const CLAIM_HOURS = 48;
const FRESH_DAYS = 180;
const MIN_CLAIM = 5;
const MAX_CLAIM = 50;
const MAX_HELD = 50;
const ALL_LIMIT = 500;
const VERIFY_FIELDS = ['company', 'position', 'industry', 'city', 'region', 'linkedin', 'status'];
const VERIFY_STATUSES = ['active', 'retired'];
const CONFLICT = 'Someone changed this alum since you opened them. Reload to see their changes.';

const IN_QUEUE = { archivedAt: null, status: { $ne: 'deceased' } };
const claimCutoff = () => new Date(Date.now() - CLAIM_HOURS * HOUR_MS);
const freshCutoff = () => new Date(Date.now() - FRESH_DAYS * DAY_MS);
const unclaimed = () => ({ $or: [{ checkout: null }, { 'checkout.at': { $lt: claimCutoff() } }] });
const due = () => ({ $or: [{ lastVerifiedAt: null }, { lastVerifiedAt: { $lt: freshCutoff() } }] });
const heldBy = (userId) => ({ 'checkout.by': userId, 'checkout.at': { $gte: claimCutoff() } });
const STALEST_FIRST = { lastVerifiedAt: 1, name: 1 };

const present = (a) => ({
  id: a._id,
  name: a.name,
  firstName: a.firstName || null,
  lastName: a.lastName || null,
  company: a.company || null,
  position: a.position || null,
  industry: a.industry || null,
  city: a.city || null,
  region: a.region || null,
  linkedin: a.linkedin || null,
  status: a.status || 'active',
  graduation: a.graduation || null,
  pledgeClass: a.pledgeClass || null,
  lastVerifiedAt: a.lastVerifiedAt || null,
  lastVerifiedByName: a.lastVerifiedByName || null,
  claimedBy: a.checkout?.byName || null,
  updatedAt: a.updatedAt,
});

const stats = async (userId) => {
  const [total, fresh, never, claims] = await Promise.all([
    Alumni.countDocuments(IN_QUEUE),
    Alumni.countDocuments({ ...IN_QUEUE, lastVerifiedAt: { $gte: freshCutoff() } }),
    Alumni.countDocuments({ ...IN_QUEUE, lastVerifiedAt: null }),
    Alumni.aggregate([
      { $match: { ...IN_QUEUE, 'checkout.at': { $gte: claimCutoff() } } },
      { $group: { _id: '$checkout.by', name: { $first: '$checkout.byName' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);
  return {
    total,
    fresh,
    never,
    freshDays: FRESH_DAYS,
    claimHours: CLAIM_HOURS,
    claims: claims.map((c) => ({ name: c.name, count: c.count, mine: String(c._id) === String(userId) })),
  };
};

const getQueue = handle('Loading the queue', async (req, res) => {
  const all = req.query.scope === 'all';
  const filter = all ? { ...IN_QUEUE, 'checkout.at': { $gte: claimCutoff() } } : { ...IN_QUEUE, ...heldBy(req.user.id) };
  const [batch, summary] = await Promise.all([
    Alumni.find(filter).sort(STALEST_FIRST).limit(all ? ALL_LIMIT : MAX_HELD).lean(),
    stats(req.user.id),
  ]);
  res.status(200).json({ error: false, data: batch.map(present), stats: summary, industries: INDUSTRIES });
});

const claimAlumni = handle('Claiming alumni', async (req, res) => {
  const requested = Number.parseInt(req.body.count, 10);
  if (!Number.isInteger(requested) || requested < MIN_CLAIM || requested > MAX_CLAIM) {
    return res.status(400).json({ error: true, message: `Claim between ${MIN_CLAIM} and ${MAX_CLAIM} alumni.` });
  }
  const held = await Alumni.countDocuments({ ...IN_QUEUE, ...heldBy(req.user.id) });
  const wanted = Math.min(requested, MAX_HELD - held);
  if (wanted <= 0) {
    return res.status(400).json({ error: true, message: `You already have ${MAX_HELD} to check. Finish or release some first.` });
  }

  const who = await actor(req);
  const checkout = { by: req.user.id, byName: who.byName, at: new Date() };
  let claimed = 0;
  while (claimed < wanted) {
    const won = await Alumni.findOneAndUpdate(
      { ...IN_QUEUE, $and: [due(), unclaimed()] },
      { $set: { checkout } },
      { sort: STALEST_FIRST, timestamps: false, projection: { _id: 1 } }
    );
    if (!won) break;
    claimed += 1;
  }

  res.status(200).json({ error: false, data: { claimed } });
});

const releaseAlumni = handle('Releasing alumni', async (req, res) => {
  const ids = Array.isArray(req.body.ids)
    ? req.body.ids.slice(0, MAX_HELD).filter((id) => mongoose.isObjectIdOrHexString(id))
    : null;
  const result = await Alumni.updateMany(
    { 'checkout.by': req.user.id, ...(ids && { _id: { $in: ids } }) },
    { $set: { checkout: null } },
    { timestamps: false }
  );
  res.status(200).json({ error: false, data: { released: result.modifiedCount } });
});

const verifyAlum = handle('Checking alum', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Alum not found.' });
  const expected = new Date(req.body.updatedAt || NaN).getTime();
  if (Number.isNaN(expected)) return res.status(400).json({ error: true, message: 'Reload and try again.' });

  const alum = await Alumni.findById(req.params.id);
  if (!alum) return res.status(404).json({ error: true, message: 'Alum not found.' });
  if (alum.archivedAt) return res.status(409).json({ error: true, message: 'This alum was archived. Skip them.' });
  if (expected !== alum.updatedAt.getTime()) return res.status(409).json({ error: true, message: CONFLICT });

  const input = req.body.changes && typeof req.body.changes === 'object' && !Array.isArray(req.body.changes) ? req.body.changes : {};
  const keys = changedKeys(alum.toObject(), input).filter((key) => VERIFY_FIELDS.includes(key));
  if (keys.includes('status') && !VERIFY_STATUSES.includes(input.status)) {
    return res.status(400).json({ error: true, message: 'Mark them active or retired here. Use the full editor for anything else.' });
  }
  const { values, problems } = cleanFields(input, keys);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });

  const who = await actor(req);
  const stamp = { lastVerifiedAt: new Date(), lastVerifiedBy: req.user.id, lastVerifiedByName: who.byName, checkout: null };
  const result = await inTransaction(async (session) => {
    const { alum: saved, changes } = await saveAlumChanges(alum, values, who, { source: 'verify', session });
    const stamped = await Alumni.findOneAndUpdate(
      { _id: alum._id, updatedAt: saved.updatedAt, lastVerifiedAt: alum.lastVerifiedAt },
      { $set: stamp },
      { new: true, session, timestamps: false }
    );
    if (!stamped) throw httpError(409, CONFLICT);
    if (!changes.length) await AlumniChange.create([{ alum: alum._id, action: 'verified', source: 'verify', ...who }], { session });
    return { alum: stamped, changed: changes.length };
  }).catch(async (error) => {
    if (error.status !== 409 || keys.length) throw error;
    const current = await Alumni.findById(alum._id).lean();
    const justChecked = current && current.updatedAt.getTime() === expected && current.lastVerifiedAt > alum.lastVerifiedAt;
    if (!justChecked) throw error;
    return { alum: current, changed: 0 };
  });

  if (result.changed) refreshAlumEmbedding(alum._id);
  res.status(200).json({ error: false, data: { ...present(result.alum), changed: result.changed } });
});

module.exports = { getQueue, claimAlumni, releaseAlumni, verifyAlum, stats };
