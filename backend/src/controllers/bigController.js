const { User, Alumni, Lineage } = require('../models');
const { DISPLAY_MODES } = require('../models/Lineage');
const { handle } = require('./alumniEditController');
const { httpError } = require('../utils/feedbackData');
const { cleanPledgeClass, currentPledgeClass, samePledgeClass } = require('../utils/pledgeClass');
const {
  BROTHER_ROLES,
  buildRef,
  familyOf,
  fullName,
  isId,
  isLocked,
  loadTarget,
  pc,
  pledgeFamilyUpdate,
  presentRef,
  searchCandidates,
  setLocked,
  validateTarget,
} = require('../utils/bigs');

const MAX_NAME = 80;
const MAX_FAMILY = 60;
const MAX_ASSIGNMENTS = 200;
const MAX_PENDING_LINEAGE = 3;

const cleanName = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

const readChoice = (body) => {
  if (body?.clear === true) return { clear: true };
  if (typeof body?.kind === 'string' && typeof body?.id === 'string') return { kind: body.kind, id: body.id };
  return null;
};

const lineageFromBody = (body, actorId, approved) => {
  const name = cleanName(body?.name);
  if (!name || name.length > MAX_NAME) throw httpError(400, 'Enter their name.');
  const pcValue = body?.pledgeClass === undefined ? {} : cleanPledgeClass(body.pledgeClass);
  if (pcValue.problem) throw httpError(400, pcValue.problem);
  const family = cleanName(body?.family);
  if (family.length > MAX_FAMILY) throw httpError(400, 'Family name is too long.');
  const displayMode = body?.displayMode === undefined ? 'named' : body.displayMode;
  if (!DISPLAY_MODES.includes(displayMode)) throw httpError(400, 'Choose named or anonymous.');
  return {
    name,
    ...(pcValue.value && { pledgeClass: pcValue.value }),
    ...(family && { family }),
    displayMode,
    approved,
    createdBy: actorId,
    ...(approved && { approvedBy: actorId }),
  };
};

const candidates = handle('Searching', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
  res.status(200).json({ error: false, data: await searchCandidates(q, { viewer: req.user }) });
});

const pendingLittles = (userId) =>
  User.find({ 'big.kind': 'user', 'big.id': userId, 'big.status': 'pending', isActive: true })
    .select('firstName lastName pledgeClass')
    .lean();

const mine = handle('Loading your big', async (req, res) => {
  const [me, requests, locked] = await Promise.all([
    User.findById(req.user.id).select('big').lean(),
    pendingLittles(req.user.id),
    isLocked(),
  ]);
  res.status(200).json({
    error: false,
    data: {
      big: presentRef(me?.big),
      locked,
      canEdit: req.user.role === 'admin' || (!locked && req.user.role !== 'pledge'),
      requests: requests.map((u) => ({ id: String(u._id), name: fullName(u), pledgeClass: pc(u.pledgeClass) || null })),
    },
  });
});

const pendingFrom = (userId) => ({ createdBy: userId, approved: false });
const dropPendingLineage = (userId) => Lineage.deleteMany(pendingFrom(userId));

const setMine = handle('Saving your big', async (req, res) => {
  if (req.user.role === 'pledge') throw httpError(403, 'Pledge eds set bigs for pledges.');
  if (req.user.role !== 'admin' && (await isLocked())) throw httpError(403, 'Bigs are locked. Ask an officer to change yours.');
  if (req.body?.notListed) {
    const fields = lineageFromBody(req.body.notListed, req.user.id, false);
    await dropPendingLineage(req.user.id);
    const record = await Lineage.create(fields);
    if ((await Lineage.countDocuments(pendingFrom(req.user.id))) > MAX_PENDING_LINEAGE) {
      await Lineage.deleteOne({ _id: record._id });
      throw httpError(429, 'Too many names are waiting for approval. Ask an officer.');
    }
    const target = { kind: 'lineage', doc: record.toObject() };
    await User.updateOne({ _id: req.user.id }, { $set: { big: buildRef(target, 'pending', req.user.id) } });
    return res.status(200).json({ error: false, data: { big: presentRef(buildRef(target, 'pending', req.user.id)) } });
  }
  const choice = readChoice(req.body);
  if (!choice) throw httpError(400, 'Choose your big.');
  if (choice.clear) {
    await User.updateOne({ _id: req.user.id }, { $unset: { big: 1 } });
    await dropPendingLineage(req.user.id);
    return res.status(200).json({ error: false, data: { big: null } });
  }
  const { target, problem } = await validateTarget('user', req.user.id, choice.kind, choice.id);
  if (problem) throw httpError(400, problem);
  const ref = buildRef(target, 'pending', req.user.id);
  await User.updateOne({ _id: req.user.id }, { $set: { big: ref } });
  await dropPendingLineage(req.user.id);
  res.status(200).json({ error: false, data: { big: presentRef(ref) } });
});

const respond = (confirm) =>
  handle('Answering', async (req, res) => {
    if (!isId(req.params.id)) throw httpError(404, 'That request was not found.');
    const filter = { _id: req.params.id, 'big.kind': 'user', 'big.id': req.user.id, 'big.status': 'pending' };
    const update = confirm ? { $set: { 'big.status': 'confirmed' } } : { $unset: { big: 1 } };
    const result = await User.updateOne(filter, update);
    if (!result.matchedCount) throw httpError(404, 'That request was not found.');
    res.status(200).json({ error: false });
  });

const targetFamilies = async (users) => {
  const families = new Map();
  for (const u of users) {
    const target = await loadTarget(u.big.kind, String(u.big.id));
    families.set(String(u._id), target ? familyOf(target) : null);
  }
  return families;
};

const queue = handle('Loading bigs', async (req, res) => {
  const [lineage, pending, confirmed, locked] = await Promise.all([
    Lineage.find({ approved: false }).sort({ createdAt: 1 }).lean(),
    User.find({ 'big.status': 'pending', isActive: true }).select('firstName lastName role big').lean(),
    User.find({ 'big.status': 'confirmed', role: { $in: BROTHER_ROLES }, isActive: true, 'directory.family': { $exists: true } })
      .select('firstName lastName directory.family big')
      .lean(),
    isLocked(),
  ]);
  const askedBy = new Map(
    (await User.find({ 'big.kind': 'lineage', 'big.id': { $in: lineage.map((l) => l._id) } }).select('firstName lastName big').lean()).map((u) => [
      String(u.big.id),
      fullName(u),
    ])
  );
  const bigFamilies = await targetFamilies(confirmed);
  const mismatches = confirmed
    .filter((u) => {
      const family = bigFamilies.get(String(u._id));
      return family && family.toLowerCase() !== String(u.directory.family).toLowerCase();
    })
    .map((u) => ({ id: String(u._id), name: fullName(u), family: u.directory.family, big: presentRef(u.big), bigFamily: bigFamilies.get(String(u._id)) }));
  res.status(200).json({
    error: false,
    data: {
      locked,
      lineage: lineage.map((l) => ({
        id: String(l._id),
        name: l.name,
        pledgeClass: pc(l.pledgeClass) || null,
        family: l.family || null,
        askedBy: askedBy.get(String(l._id)) || null,
      })),
      confirmations: pending
        .filter((u) => u.big.kind !== 'lineage')
        .map((u) => ({ id: String(u._id), name: fullName(u), role: u.role, big: presentRef(u.big), waitingOnBig: u.big.kind === 'user' })),
      mismatches,
    },
  });
});

const approveLineage = handle('Approving', async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Not found.');
  const displayMode = req.body?.displayMode === undefined ? 'named' : req.body.displayMode;
  if (!DISPLAY_MODES.includes(displayMode)) throw httpError(400, 'Choose named or anonymous.');
  const record = await Lineage.findOneAndUpdate(
    { _id: req.params.id, approved: false },
    { $set: { approved: true, approvedBy: req.user.id, displayMode } },
    { new: true }
  );
  if (!record) throw httpError(404, 'Not found.');
  await User.updateMany({ 'big.kind': 'lineage', 'big.id': record._id }, { $set: { 'big.status': 'confirmed', 'big.name': record.name } });
  res.status(200).json({ error: false });
});

const rejectLineage = handle('Rejecting', async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Not found.');
  const record = await Lineage.findOneAndDelete({ _id: req.params.id, approved: false });
  if (!record) throw httpError(404, 'Not found.');
  await User.updateMany({ 'big.kind': 'lineage', 'big.id': record._id }, { $unset: { big: 1 } });
  res.status(200).json({ error: false });
});

const decideUser = (confirm) =>
  handle('Saving', async (req, res) => {
    if (!isId(req.params.id)) throw httpError(404, 'Not found.');
    const filter = { _id: req.params.id, 'big.status': 'pending' };
    if (confirm) {
      const user = await User.findOne(filter).select('big.kind').lean();
      if (!user) throw httpError(404, 'Not found.');
      if (user.big.kind === 'lineage') throw httpError(400, 'Approve or reject that name in the former members list instead.');
    }
    const update = confirm ? { $set: { 'big.status': 'confirmed' } } : { $unset: { big: 1 } };
    const result = await User.updateOne(confirm ? { ...filter, 'big.kind': { $ne: 'lineage' } } : filter, update);
    if (!result.matchedCount) throw httpError(404, 'Not found.');
    res.status(200).json({ error: false });
  });

const setFor = (kind) =>
  handle('Saving big', async (req, res) => {
    if (!isId(req.params.id)) throw httpError(404, 'Not found.');
    const Model = kind === 'user' ? User : Alumni;
    const self = await Model.findById(req.params.id).select('role').lean();
    if (!self) throw httpError(404, 'Not found.');
    const choice = readChoice(req.body);
    if (!choice) throw httpError(400, 'Choose a big.');
    if (choice.clear) {
      await Model.updateOne({ _id: req.params.id }, { $unset: { big: 1 } });
      return res.status(200).json({ error: false, data: { big: null } });
    }
    const { target, problem } = await validateTarget(kind, req.params.id, choice.kind, choice.id);
    if (problem) throw httpError(400, problem);
    const ref = buildRef(target, 'confirmed', req.user.id);
    const family = kind === 'user' && self.role === 'pledge' ? pledgeFamilyUpdate(target) : {};
    await Model.updateOne({ _id: req.params.id }, { $set: { big: ref, ...family } });
    res.status(200).json({ error: false, data: { big: presentRef(ref) } });
  });

const createLineage = handle('Adding', async (req, res) => {
  const record = await Lineage.create(lineageFromBody(req.body, req.user.id, true));
  res.status(201).json({ error: false, data: { id: String(record._id), name: record.name } });
});

const updateLineage = handle('Saving', async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Not found.');
  const set = {};
  if (req.body?.displayMode !== undefined) {
    if (!DISPLAY_MODES.includes(req.body.displayMode)) throw httpError(400, 'Choose named or anonymous.');
    set.displayMode = req.body.displayMode;
  }
  if (req.body?.name !== undefined) {
    const name = cleanName(req.body.name);
    if (!name || name.length > MAX_NAME) throw httpError(400, 'Enter their name.');
    set.name = name;
  }
  if (!Object.keys(set).length) throw httpError(400, 'Nothing to change.');
  const record = await Lineage.findByIdAndUpdate(req.params.id, { $set: set }, { new: true });
  if (!record) throw httpError(404, 'Not found.');
  if (set.name) await User.updateMany({ 'big.kind': 'lineage', 'big.id': record._id }, { $set: { 'big.name': set.name } });
  res.status(200).json({ error: false });
});

const updateSettings = handle('Saving', async (req, res) => {
  if (typeof req.body?.locked !== 'boolean') throw httpError(400, 'Choose locked or unlocked.');
  await setLocked(req.body.locked);
  res.status(200).json({ error: false, data: { locked: req.body.locked } });
});

const currentPledges = async (term) => {
  const pledges = await User.find({ role: 'pledge', isActive: true }).select('firstName lastName pledgeClass big directory.family photo').lean();
  return pledges.filter((p) => !p.pledgeClass?.term || samePledgeClass(p.pledgeClass, term));
};

const pledgeBigs = handle('Loading pledges', async (req, res) => {
  const term = currentPledgeClass();
  const pledges = await currentPledges(term);
  res.status(200).json({
    error: false,
    data: {
      pledgeClass: term,
      pledges: pledges
        .sort((a, b) => fullName(a).localeCompare(fullName(b)))
        .map((p) => ({ id: String(p._id), name: fullName(p), family: p.directory?.family || null, big: presentRef(p.big) })),
    },
  });
});

const assignPledgeBigs = handle('Saving bigs', async (req, res) => {
  const assignments = Array.isArray(req.body?.assignments) ? req.body.assignments : null;
  if (!assignments || !assignments.length || assignments.length > MAX_ASSIGNMENTS) throw httpError(400, 'Nothing to save.');
  const pledgeIds = new Set((await currentPledges(currentPledgeClass())).map((p) => String(p._id)));
  const writes = [];
  const problems = [];
  for (const item of assignments) {
    const pledgeId = typeof item?.pledgeId === 'string' ? item.pledgeId : '';
    if (!pledgeIds.has(pledgeId)) {
      problems.push({ pledgeId, problem: 'Not in the current pledge class.' });
      continue;
    }
    const choice = readChoice(item);
    if (!choice) {
      problems.push({ pledgeId, problem: 'Choose a big.' });
      continue;
    }
    if (choice.clear) {
      writes.push({ updateOne: { filter: { _id: pledgeId, role: 'pledge' }, update: { $unset: { big: 1 } } } });
      continue;
    }
    const { target, problem } = await validateTarget('user', pledgeId, choice.kind, choice.id);
    if (problem) {
      problems.push({ pledgeId, problem });
      continue;
    }
    writes.push({
      updateOne: {
        filter: { _id: pledgeId, role: 'pledge' },
        update: { $set: { big: buildRef(target, 'confirmed', req.user.id), ...pledgeFamilyUpdate(target) } },
      },
    });
  }
  if (problems.length) return res.status(400).json({ error: true, message: 'Some bigs could not be saved.', data: { problems } });
  if (writes.length) await User.bulkWrite(writes);
  res.status(200).json({ error: false, data: { saved: writes.length } });
});

module.exports = {
  approveLineage,
  assignPledgeBigs,
  candidates,
  createLineage,
  decideUser,
  mine,
  pledgeBigs,
  queue,
  rejectLineage,
  respond,
  setFor,
  setMine,
  updateLineage,
  updateSettings,
};
