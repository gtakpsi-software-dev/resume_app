const mongoose = require('mongoose');
const { Alumni, AlumniChange, User } = require('../models');
const { importKey } = require('../utils/alumniNormalize');
const { cleanAlumInput, diff, toCsv, EDITABLE } = require('../utils/alumniEdit');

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

const findAlum = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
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

  const name = `${values.firstName} ${values.lastName}`;
  try {
    const alum = await Alumni.create({ ...values, name, industryRaw: values.industry, importKey: importKey({ ...values, name }) });
    const changes = diff({}, values);
    await AlumniChange.create({ alum: alum._id, action: 'created', changes, ...(await actor(req)) });
    res.status(201).json({ error: false, data: editable(alum) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: true, message: 'This alum is already in the directory. Search for them and edit that record instead.' });
    }
    throw error;
  }
});

const updateAlum = handle('Saving alum', async (req, res) => {
  const alum = await findAlum(req, res);
  if (!alum) return;

  if (req.body.updatedAt && new Date(req.body.updatedAt).getTime() !== alum.updatedAt.getTime()) {
    return res.status(409).json({ error: true, message: 'Someone else changed this alum while you were editing. Close and reopen to see their changes.' });
  }

  const { values, problems } = cleanAlumInput(req.body);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });

  const changes = diff(alum.toObject(), values);
  if (!changes.length) return res.status(200).json({ error: false, data: editable(alum), unchanged: true });

  alum.set({
    ...values,
    name: `${values.firstName} ${values.lastName}`,
    ...(changes.some((c) => c.field === 'industry') && { industryRaw: values.industry }),
    ...(changes.some((c) => c.field === 'major') && { majorRaw: values.major }),
  });
  await alum.save();
  await AlumniChange.create({ alum: alum._id, action: 'updated', changes, ...(await actor(req)) });
  res.status(200).json({ error: false, data: editable(alum) });
});

const setArchived = (archived) =>
  handle(archived ? 'Archiving alum' : 'Restoring alum', async (req, res) => {
    const alum = await findAlum(req, res);
    if (!alum) return;
    if (Boolean(alum.archivedAt) !== archived) {
      alum.archivedAt = archived ? new Date() : null;
      await alum.save();
      await AlumniChange.create({ alum: alum._id, action: archived ? 'archived' : 'restored', ...(await actor(req)) });
    }
    res.status(200).json({ error: false, data: editable(alum) });
  });

const alumHistory = handle('Loading history', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: true, message: 'Alum not found.' });
  const entries = await AlumniChange.find({ alum: req.params.id }).sort({ createdAt: -1 }).limit(HISTORY_LIMIT).lean();
  res.status(200).json({
    error: false,
    data: entries.map(({ _id, action, changes, byName, createdAt }) => ({ id: _id, action, changes, byName, createdAt })),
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
  getAlum,
  createAlum,
  updateAlum,
  archiveAlum: setArchived(true),
  restoreAlum: setArchived(false),
  alumHistory,
  exportAlumni,
};
