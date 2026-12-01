const mongoose = require('mongoose');
const { User, Resume } = require('../models');
const { parseDirectory } = require('../utils/directoryImport');
const { planDirectory, brief } = require('../utils/directoryPlan');
const { BY_KEY, cleanValue } = require('../utils/directoryFields');
const { editableValues, changedOnly, applyFields } = require('../utils/directoryWrite');
const { BROTHER_ROLES, hasGtid } = require('../utils/memberView');
const { currentTerm, termStart, isOpenNow } = require('../utils/memberTerm');
const { termText } = require('../utils/directoryValues');

const DUPLICATE_KEY = 11000;

const onlyDuplicates = (error) =>
  error.code === DUPLICATE_KEY || (error.writeErrors?.length > 0 && error.writeErrors.every((e) => e.code === DUPLICATE_KEY));

const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error(`${label} error:`, error);
    res.status(500).json({ error: true, message: `Error ${label.toLowerCase()}.` });
  }
};

const presentPlan = (plan, parsed, notInSheet, saved) => ({
  saved,
  added: plan.added.map(({ person }) => ({
    email: person.email,
    firstName: person.fields.firstName,
    lastName: person.fields.lastName,
    status: person.fields.status || null,
  })),
  updated: plan.updated.map(({ user, changes, kept, review }) => ({
    id: String(user._id),
    email: user.email,
    name: `${user.firstName} ${user.lastName}`,
    changes,
    kept,
    review,
  })),
  possibleMatches: plan.possibleMatches,
  unchanged: plan.unchanged,
  skipped: [...parsed.skipped, ...plan.skipped].sort((a, b) => a.line - b.line),
  notes: parsed.notes,
  warnings: parsed.warnings,
  notInSheet: notInSheet.map(brief),
});

const withAccess = (update, access) => (access ? { ...update, $set: { ...(update?.$set || {}), ...access } } : update);

const writePlan = async (plan, now, restore) => {
  const operations = [
    ...plan.added.map(({ document }) => ({ insertOne: { document } })),
    ...plan.updated
      .map(({ user, update, access }) => ({ user, update: withAccess(update, restore.has(String(user._id)) ? access : null) }))
      .filter(({ update }) => update)
      .map(({ user, update }) => ({ updateOne: { filter: { _id: user._id, role: user.role }, update } })),
  ];
  if (operations.length) {
    await User.bulkWrite(operations, { ordered: false }).catch((error) => {
      if (!onlyDuplicates(error)) throw error;
    });
  }
  if (plan.touched.length) await User.updateMany({ _id: { $in: plan.touched } }, { $set: { 'directory.importedAt': now } });
};

const importDirectory = handle('Importing directory', async (req, res) => {
  let parsed;
  try {
    parsed = parseDirectory(typeof req.body.text === 'string' ? req.body.text : '');
  } catch (error) {
    return res.status(400).json({ error: true, message: `Couldn't read that file: ${error.message}` });
  }
  if (!parsed.people.length) {
    return res.status(400).json({ error: true, message: 'No rows with a name and personal email were found.', data: { skipped: parsed.skipped } });
  }

  const now = new Date();
  const existing = await User.find().select('+directory.gtidHash').lean();
  const plan = planDirectory(parsed.people, existing, now);
  const touched = new Set(plan.touched.map(String));
  const notInSheet = existing
    .filter((u) => u.isActive && BROTHER_ROLES.includes(u.role) && !touched.has(String(u._id)))
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));

  const saved = req.body.dryRun === false;
  const adminIds = new Set(existing.filter((u) => u.role === 'admin').map((u) => String(u._id)));
  const restore = new Set(
    (Array.isArray(req.body.restore) ? req.body.restore.filter((id) => typeof id === 'string') : []).filter(
      (id) => req.user.isOwner || !adminIds.has(id)
    )
  );
  if (saved) await writePlan(plan, now, restore);
  res.status(200).json({ error: false, data: presentPlan(plan, parsed, notInSheet, saved) });
});

const findUser = (id) => (mongoose.isObjectIdOrHexString(id) ? User.findById(id).lean() : null);

const presentEditable = async (user) => ({
  id: String(user._id),
  name: `${user.firstName} ${user.lastName}`,
  email: user.email,
  role: user.role,
  fromDirectory: Boolean(user.directory?.importedAt),
  importedAt: user.directory?.importedAt || null,
  values: editableValues(user, await hasGtid(user._id)),
  locks: user.directoryLocks || [],
});

const getMemberDirectory = handle('Loading directory info', async (req, res) => {
  const user = await findUser(req.params.id);
  if (!user) return res.status(404).json({ error: true, message: 'That member was not found.' });
  res.status(200).json({ error: false, data: await presentEditable(user) });
});

const readEdits = (body) => {
  const raw = body.values && typeof body.values === 'object' && !Array.isArray(body.values) ? body.values : {};
  const changes = {};
  const problems = [];
  Object.entries(raw).forEach(([key, value]) => {
    if (!BY_KEY.has(key)) return problems.push(`Unknown field ${key}.`);
    const { value: cleaned, problem } = cleanValue(key, value);
    if (problem) problems.push(problem);
    else changes[key] = cleaned;
  });
  const unlock = Array.isArray(body.unlock) ? body.unlock.filter((key) => BY_KEY.has(key)) : [];
  return { changes, problems, unlock };
};

const updateMemberDirectory = handle('Saving directory info', async (req, res) => {
  const user = await findUser(req.params.id);
  if (!user) return res.status(404).json({ error: true, message: 'That member was not found.' });

  const { changes, problems, unlock } = readEdits(req.body);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });
  const changed = changedOnly(user, changes);
  if (!Object.keys(changed).length && !unlock.length) {
    return res.status(200).json({ error: false, data: await presentEditable(user) });
  }

  await applyFields(user, changed, { lock: Object.keys(changed), unlock });
  res.status(200).json({ error: false, data: await presentEditable(await findUser(user._id)) });
});

const semesterCheck = handle('Loading semester check', async (req, res) => {
  const now = new Date();
  const term = currentTerm(now);
  const start = termStart(term);
  const brothers = await User.find({ isActive: true, role: { $in: BROTHER_ROLES } })
    .sort({ lastName: 1, firstName: 1 })
    .lean();
  const resumes = await Resume.find({ owner: { $in: brothers.map((b) => b._id) }, isActive: true }).select('owner updatedAt').lean();
  const byOwner = new Map(resumes.map((r) => [String(r.owner), r]));
  const row = (user) => ({ ...brief(user), registered: Boolean(user.password) });

  res.status(200).json({
    error: false,
    data: {
      term: termText(term),
      brothers: brothers.length,
      notOpen: brothers.filter((b) => !isOpenNow(b, now)).map(row),
      staleResume: brothers
        .filter((b) => !byOwner.has(String(b._id)) || new Date(byOwner.get(String(b._id)).updatedAt) < start)
        .map((b) => ({ ...row(b), resumeUpdatedAt: byOwner.get(String(b._id))?.updatedAt || null })),
    },
  });
});

module.exports = { importDirectory, getMemberDirectory, updateMemberDirectory, semesterCheck };
