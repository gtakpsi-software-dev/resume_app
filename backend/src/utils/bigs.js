const mongoose = require('mongoose');
const { User, Alumni, Lineage, Setting } = require('../models');
const { BIG_KINDS } = require('../models/bigRef');

const LOCK_KEY = 'bigsLocked';
const MAX_DEPTH = 40;
const BROTHER_ROLES = ['brother', 'admin'];

const isId = (value) => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
const fullName = (doc) => doc.name || `${doc.firstName || ''} ${doc.lastName || ''}`.trim();
const pc = (value) => (value?.term && value?.year ? { term: value.term, year: value.year } : undefined);

const MODELS = { user: User, alumni: Alumni, lineage: Lineage };

const loadTarget = async (kind, id) => {
  if (!BIG_KINDS.includes(kind) || !isId(String(id))) return null;
  if (kind === 'user') {
    const user = await User.findById(id).select('firstName lastName role isActive pledgeClass directory.family big').lean();
    return user && user.role !== 'pledge' ? { kind, doc: user } : null;
  }
  if (kind === 'alumni') {
    const alum = await Alumni.findOne({ _id: id, archivedAt: null }).select('name firstName lastName pledgeClass family big').lean();
    return alum ? { kind, doc: alum } : null;
  }
  const record = await Lineage.findById(id).lean();
  return record ? { kind, doc: record } : null;
};

const familyOf = (target) => (target.kind === 'user' ? target.doc.directory?.family : target.doc.family) || null;

const snapshot = (target) => ({ name: fullName(target.doc), pledgeClass: pc(target.doc.pledgeClass) });

const makesCycle = async (selfKind, selfId, target) => {
  let current = target;
  for (let depth = 0; current && depth < MAX_DEPTH; depth += 1) {
    if (current.kind === selfKind && String(current.doc._id) === String(selfId)) return true;
    const next = current.doc.big;
    if (!next?.kind) return false;
    current = await loadTarget(next.kind, String(next.id));
  }
  return Boolean(current);
};

const buildRef = (target, status, actorId) => ({
  kind: target.kind,
  id: target.doc._id,
  ...snapshot(target),
  status,
  setBy: actorId,
  setAt: new Date(),
});

const presentRef = (ref) =>
  ref?.kind
    ? { kind: ref.kind, id: String(ref.id), name: ref.name || null, pledgeClass: pc(ref.pledgeClass) || null, status: ref.status || 'pending' }
    : null;

const isLocked = async () => Boolean((await Setting.findOne({ key: LOCK_KEY }).lean())?.value);

const setLocked = (locked) => Setting.findOneAndUpdate({ key: LOCK_KEY }, { $set: { value: Boolean(locked) } }, { upsert: true });

const validateTarget = async (selfKind, selfId, kind, id) => {
  const target = await loadTarget(kind, id);
  if (!target) return { problem: 'That person was not found.' };
  if (target.kind === selfKind && String(target.doc._id) === String(selfId)) return { problem: "You can't be your own big." };
  if (target.kind === 'lineage' && !target.doc.approved) return { problem: 'That name is still waiting for an admin to approve it.' };
  if (await makesCycle(selfKind, selfId, target)) return { problem: "That would make someone their own big's big." };
  return { target };
};

const pledgeFamilyUpdate = (target) => {
  const family = familyOf(target);
  return family ? { 'directory.family': family } : {};
};

const searchCandidates = async (q, { excludeUserId, viewer } = {}) => {
  const terms = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 4);
  if (!terms.length) return [];
  const pattern = (term) => new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const nameMatch = (fields) => ({ $and: terms.map((t) => ({ $or: fields.map((f) => ({ [f]: pattern(t) })) })) });
  const [users, alumni, lineage] = await Promise.all([
    User.find({ role: { $in: BROTHER_ROLES }, ...(excludeUserId && { _id: { $ne: excludeUserId } }), ...nameMatch(['firstName', 'lastName', 'altName']) })
      .select('firstName lastName isActive pledgeClass directory.family')
      .limit(8)
      .lean(),
    Alumni.find({ archivedAt: null, ...nameMatch(['name', 'altName']) }).select('name pledgeClass company family').limit(8).lean(),
    Lineage.find({ approved: true, ...(viewer?.role !== 'admin' && { displayMode: { $ne: 'anonymous' } }), ...nameMatch(['name']) }).limit(5).lean(),
  ]);
  return [
    ...users.map((u) => ({ kind: 'user', id: String(u._id), name: fullName(u), pledgeClass: pc(u.pledgeClass) || null, detail: u.isActive ? 'Brother' : 'Former member', family: u.directory?.family || null })),
    ...alumni.map((a) => ({ kind: 'alumni', id: String(a._id), name: fullName(a), pledgeClass: pc(a.pledgeClass) || null, detail: a.company ? `Alum · ${a.company}` : 'Alum', family: a.family || null })),
    ...lineage.map((l) => ({ kind: 'lineage', id: String(l._id), name: l.name, pledgeClass: pc(l.pledgeClass) || null, detail: 'Former member', family: l.family || null })),
  ];
};

const handOffBigs = async (user, alum, session) => {
  if (user.big?.kind && !alum.big?.kind) {
    await Alumni.updateOne({ _id: alum._id }, { $set: { big: user.big } }, { session });
  }
  if (user.directory?.family && !alum.family) {
    await Alumni.updateOne({ _id: alum._id }, { $set: { family: user.directory.family } }, { session });
  }
  const from = { 'big.kind': 'user', 'big.id': user._id };
  const to = { $set: { 'big.kind': 'alumni', 'big.id': alum._id } };
  await Promise.all([User.updateMany(from, to, { session }), Alumni.updateMany(from, to, { session }), Lineage.updateMany(from, to, { session })]);
};

module.exports = {
  BROTHER_ROLES,
  MODELS,
  buildRef,
  familyOf,
  fullName,
  handOffBigs,
  isId,
  isLocked,
  loadTarget,
  pc,
  pledgeFamilyUpdate,
  presentRef,
  searchCandidates,
  setLocked,
  validateTarget,
};
