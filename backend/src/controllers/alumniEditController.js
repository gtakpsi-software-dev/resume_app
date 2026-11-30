const mongoose = require('mongoose');
const { Alumni, AlumniChange, User } = require('../models');
const { importKey } = require('../utils/alumniNormalize');
const { cleanAlumInput, cleanFields, changedKeys, diff, toCsv, EDITABLE } = require('../utils/alumniEdit');
const { refreshAlumEmbedding } = require('../utils/alumniEmbedding');

const HISTORY_LIMIT = 100;

const editable = (alum) => ({
  id: alum._id,
  ...Object.fromEntries(EDITABLE.map((key) => [key, alum[key] ?? null])),
  possibleDuplicate: Boolean(alum.possibleDuplicate),
  archivedAt: alum.archivedAt || null,
  updatedAt: alum.updatedAt,
});

const actor = async (req) => {
  const user = await User.findById(req.user.id).select('firstName lastName').lean();
  return { by: req.user.id, byName: user ? `${user.firstName} ${user.lastName}` : req.user.email };
};

const CONFLICT = 'Someone else changed this alum while you were editing. Close and reopen to see their changes.';
const DUPLICATE = 'This alum is already in the directory. Search for them and edit that record instead.';
const ARCHIVED_DUPLICATE = 'This alum is archived. Turn on Archived to find and restore them.';

const httpError = (status, message) => Object.assign(new Error(message), { status });

const inTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

const duplicateError = async (key) =>
  httpError(409, (await Alumni.exists({ importKey: key, archivedAt: { $ne: null } })) ? ARCHIVED_DUPLICATE : DUPLICATE);

const withSession = (session, work) => (session ? work(session) : inTransaction(work));

const saveNewAlum = async (values, who, { source = 'editor', session } = {}) => {
  const name = `${values.firstName} ${values.lastName}`;
  const key = importKey({ ...values, name });
  const possibleDuplicate = Boolean(await Alumni.exists({ name }).collation({ locale: 'en', strength: 2 }));
  try {
    return await withSession(session, async (s) => {
      const [alum] = await Alumni.create(
        [{ ...values, name, possibleDuplicate, industryRaw: values.industry, importKey: key }],
        { session: s }
      );
      await AlumniChange.create([{ alum: alum._id, action: 'created', changes: diff({}, values), source, ...who }], { session: s });
      return alum;
    });
  } catch (error) {
    if (error.code === 11000) throw await duplicateError(key);
    throw error;
  }
};

const saveAlumChanges = async (alum, values, who, { source = 'editor', session } = {}) => {
  const changes = diff(alum.toObject(), values);
  if (!changes.length) return { alum, changes };
  const changed = new Set(changes.map((c) => c.field));
  const set = {
    ...Object.fromEntries(changes.map((c) => [c.field, c.to])),
    ...((changed.has('firstName') || changed.has('lastName')) && {
      name: `${values.firstName ?? alum.firstName} ${values.lastName ?? alum.lastName}`,
    }),
    ...(changed.has('industry') && { industryRaw: values.industry }),
    ...(changed.has('major') && { majorRaw: values.major }),
  };
  const key = importKey({ ...alum.toObject(), ...values });
  if (key !== alum.importKey) set.importKey = key;
  try {
    const saved = await withSession(session, async (s) => {
      const updated = await Alumni.findOneAndUpdate({ _id: alum._id, updatedAt: alum.updatedAt }, { $set: set }, { new: true, session: s });
      if (!updated) throw httpError(409, CONFLICT);
      await AlumniChange.create([{ alum: alum._id, action: 'updated', changes, source, ...who }], { session: s });
      return updated;
    });
    return { alum: saved, changes };
  } catch (error) {
    if (error.code === 11000) throw await duplicateError(key);
    throw error;
  }
};

const findAlum = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    res.status(404).json({ error: true, message: 'Alum not found.' });
    return null;
  }
  const alum = await Alumni.findById(req.params.id);
  if (!alum) res.status(404).json({ error: true, message: 'Alum not found.' });
  return alum;
};

const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: true, message: error.message });
    console.error(`${label} error:`, error);
    res.status(500).json({ error: true, message: `Error ${label.toLowerCase()}.` });
  }
};

const getAlum = handle('Loading alum', async (req, res) => {
  const alum = await findAlum(req, res);
  if (alum) res.status(200).json({ error: false, data: editable(alum) });
});

const createAlum = handle('Adding alum', async (req, res) => {
  const { values, problems } = cleanAlumInput(req.body);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });
  const alum = await saveNewAlum(values, await actor(req));
  refreshAlumEmbedding(alum._id);
  res.status(201).json({ error: false, data: editable(alum) });
});

const updateAlum = handle('Saving alum', async (req, res) => {
  const expected = new Date(req.body.updatedAt || NaN).getTime();
  if (Number.isNaN(expected)) return res.status(400).json({ error: true, message: 'Reopen this alum and try again.' });

  const alum = await findAlum(req, res);
  if (!alum) return;
  if (alum.archivedAt) return res.status(409).json({ error: true, message: 'Restore this alum before editing.' });
  if (expected !== alum.updatedAt.getTime()) return res.status(409).json({ error: true, message: CONFLICT });

  const { values, problems } = cleanFields(req.body, changedKeys(alum.toObject(), req.body), alum);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });

  const { alum: saved, changes } = await saveAlumChanges(alum, values, await actor(req));
  if (changes.length) refreshAlumEmbedding(saved._id);
  res.status(200).json({ error: false, data: editable(saved), ...(!changes.length && { unchanged: true }) });
});

const setArchived = (archived) =>
  handle(archived ? 'Archiving alum' : 'Restoring alum', async (req, res) => {
    const alum = await findAlum(req, res);
    if (!alum) return;
    if (Boolean(alum.archivedAt) === archived) return res.status(200).json({ error: false, data: editable(alum) });
    const who = await actor(req);
    const saved = await inTransaction(async (session) => {
      const updated = await Alumni.findOneAndUpdate(
        { _id: alum._id, archivedAt: archived ? null : { $ne: null } },
        { $set: { archivedAt: archived ? new Date() : null } },
        { new: true, session }
      );
      if (!updated) throw httpError(409, CONFLICT);
      await AlumniChange.create([{ alum: alum._id, action: archived ? 'archived' : 'restored', ...who }], { session });
      return updated;
    });
    res.status(200).json({ error: false, data: editable(saved) });
  });

const alumHistory = handle('Loading history', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Alum not found.' });
  const entries = await AlumniChange.find({ alum: req.params.id }).sort({ createdAt: -1 }).limit(HISTORY_LIMIT).lean();
  res.status(200).json({
    error: false,
    data: entries.map(({ _id, action, changes, byName, source, createdAt }) => ({ id: _id, action, changes, byName, source, createdAt })),
  });
});

const exportAlumni = handle('Exporting alumni', async (req, res) => {
  const alumni = await Alumni.find({ archivedAt: null }).sort({ lastName: 1, firstName: 1 }).lean();
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="alumni-${date}.csv"`);
  res.status(200).send(`﻿${toCsv(alumni)}`);
});

module.exports = {
  editable,
  actor,
  handle,
  httpError,
  inTransaction,
  saveNewAlum,
  saveAlumChanges,
  getAlum,
  createAlum,
  updateAlum,
  archiveAlum: setArchived(true),
  restoreAlum: setArchived(false),
  alumHistory,
  exportAlumni,
};
