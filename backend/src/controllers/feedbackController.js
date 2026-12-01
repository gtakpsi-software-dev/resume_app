const mongoose = require('mongoose');
const { User, OneOnOne, FeedbackWeek } = require('../models');
const { handle } = require('./alumniEditController');
const { isEnabled } = require('../utils/features');
const { SECTIONS, BROTHER_TYPES, SCORE_LABELS } = require('../utils/feedbackRubric');
const {
  httpError,
  fullName,
  activeTerm,
  requireActiveTerm,
  termWeeks,
  weekFor,
  presentWeek,
  presentPledge,
  pledgeView,
} = require('../utils/feedbackData');

const NOTE_MIN = 10;
const NOTE_MAX = 4000;
const DUPLICATE_KEY = 11000;
const MODES = ['in_person', 'virtual'];
const NO_WEEK = 'No 1:1 week is open right now. Ask a pledge ed to add this week to the plan.';
const LOCKED = "This week's deadline passed, so this 1:1 can't be changed.";

const isId = (id) => mongoose.isObjectIdOrHexString(id);
const text = (value) => (typeof value === 'string' ? value.trim() : '');

const cleanCommon = (body, problems) => {
  const values = {};
  if (typeof body.onTime === 'boolean') values.onTime = body.onTime;
  else problems.push('Say whether the pledge was on time.');
  if (typeof body.longEnough === 'boolean') values.longEnough = body.longEnough;
  else problems.push('Say whether the 1:1 lasted at least 25 minutes.');
  if (MODES.includes(body.mode)) values.mode = body.mode;
  else problems.push('Say whether the 1:1 was in person or virtual.');
  const additional = text(body.additional);
  if (additional.length > NOTE_MAX) problems.push(`Additional notes must be ${NOTE_MAX} characters or fewer.`);
  values.additional = additional || undefined;
  return values;
};

const cleanRatings = (raw, problems) => {
  const ratings = {};
  SECTIONS.forEach((section) => {
    ratings[section.key] = {};
    section.metrics.forEach((metric) => {
      const value = raw?.[section.key]?.[metric.key];
      if (Number.isInteger(value) && SCORE_LABELS[value]) ratings[section.key][metric.key] = value;
      else problems.push(`Rate ${section.label}: ${metric.label} from 1 to 5.`);
    });
  });
  return ratings;
};

const cleanNotes = (raw, problems) =>
  Object.fromEntries(
    SECTIONS.map((section) => {
      const note = text(raw?.[section.key]);
      if (note.length < NOTE_MIN) problems.push(`Write at least ${NOTE_MIN} characters of ${section.label} notes.`);
      else if (note.length > NOTE_MAX) problems.push(`${section.label} notes must be ${NOTE_MAX} characters or fewer.`);
      return [section.key, note];
    })
  );

const cleanEntry = (body, type) => {
  const problems = [];
  const values = cleanCommon(body, problems);
  if (type === 'networking') {
    values.ratings = cleanRatings(body.ratings, problems);
    values.notes = cleanNotes(body.notes, problems);
    if (typeof body.resumeReviewed === 'boolean') values.resumeReviewed = body.resumeReviewed;
    else problems.push("Say whether the pledge's resume was reviewed.");
    if (typeof body.coldCall === 'boolean') values.coldCall = body.coldCall;
    else problems.push('Say whether the pledge was asked a cold call question.');
  } else if (['yes', 'no'].includes(body.emailAppropriate)) {
    values.emailAppropriate = body.emailAppropriate;
  } else {
    problems.push("Say whether the pledge's email was appropriate for a brotherhood 1:1.");
  }
  if (problems.length) throw httpError(400, problems.join(' '));
  return values;
};

const presentEntry = (doc, week, now = new Date()) => ({
  id: doc._id,
  type: doc.type,
  pledge: doc.pledge?._id ? { id: doc.pledge._id, name: fullName(doc.pledge) } : { id: doc.pledge, name: null },
  week: week ? { id: week._id, label: week.label, deadline: week.deadline } : null,
  onTime: doc.onTime,
  longEnough: doc.longEnough,
  mode: doc.mode,
  virtualStatus: doc.virtualStatus,
  ratings: doc.ratings || null,
  notes: doc.notes || null,
  additional: doc.additional || '',
  resumeReviewed: doc.resumeReviewed ?? null,
  coldCall: doc.coldCall ?? null,
  emailAppropriate: doc.emailAppropriate || null,
  editable: Boolean(week) && new Date(week.deadline) > now,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const listPledges = handle('Loading pledges', async (req, res) => {
  const pledges = await User.find({ role: 'pledge', isActive: true })
    .select('firstName lastName photo pledgeClass')
    .sort({ firstName: 1, lastName: 1 })
    .lean();
  res.status(200).json({ error: false, data: pledges.map(presentPledge) });
});

const currentWeek = handle('Loading week', async (req, res) => {
  const term = await activeTerm();
  const week = term && weekFor(await termWeeks(term._id), new Date());
  res.status(200).json({ error: false, data: week ? presentWeek(week) : null });
});

const createEntry = handle('Saving 1:1', async (req, res) => {
  const type = req.body.type;
  if (!BROTHER_TYPES.includes(type)) throw httpError(400, 'Choose networking or brotherhood.');
  if (!isId(req.body.pledgeId)) throw httpError(400, 'Choose a pledge.');
  const values = cleanEntry(req.body, type);

  const term = await requireActiveTerm();
  const week = weekFor(await termWeeks(term._id), new Date());
  if (!week) throw httpError(409, NO_WEEK);
  const pledge = await User.findOne({ _id: req.body.pledgeId, role: 'pledge', isActive: true }).select('firstName lastName');
  if (!pledge) throw httpError(400, 'Choose a current pledge.');

  const key = { week: week._id, brother: req.user.id, pledge: pledge._id, type };
  const duplicate = `You already logged a ${type} 1:1 with this pledge this week. Edit that one instead.`;
  if (await OneOnOne.exists(key)) throw httpError(409, duplicate);
  let doc;
  try {
    doc = await OneOnOne.create({
      ...key,
      ...values,
      term: term._id,
      virtualStatus: values.mode === 'virtual' ? 'pending' : null,
      loggedBy: req.user.id,
    });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) throw httpError(409, duplicate);
    throw error;
  }
  res.status(201).json({ error: false, data: presentEntry({ ...doc.toObject(), pledge }, week) });
});

const listMine = handle('Loading your 1:1s', async (req, res) => {
  const term = await activeTerm();
  if (!term) return res.status(200).json({ error: false, data: { term: null, entries: [] } });
  const [weeks, docs] = await Promise.all([
    termWeeks(term._id),
    OneOnOne.find({ term: term._id, brother: req.user.id }).populate('pledge', 'firstName lastName').sort({ createdAt: -1 }).lean(),
  ]);
  const byId = new Map(weeks.map((w) => [String(w._id), w]));
  res.status(200).json({
    error: false,
    data: {
      term: { id: term._id, label: `${term.term} ${term.year}` },
      entries: docs.map((doc) => presentEntry(doc, byId.get(String(doc.week)))),
    },
  });
});

const loadOwn = async (req) => {
  if (!isId(req.params.id)) throw httpError(404, '1:1 not found.');
  const doc = await OneOnOne.findOne({ _id: req.params.id, brother: req.user.id });
  if (!doc) throw httpError(404, '1:1 not found.');
  const week = await FeedbackWeek.findById(doc.week).lean();
  if (!week || new Date(week.deadline) <= new Date()) throw httpError(409, LOCKED);
  return { doc, week };
};

const updateEntry = handle('Saving 1:1', async (req, res) => {
  const { doc, week } = await loadOwn(req);
  if (req.body.type !== undefined && req.body.type !== doc.type) {
    throw httpError(400, "The type of a 1:1 can't change. Delete it and log it again.");
  }
  if (req.body.pledgeId !== undefined && String(req.body.pledgeId) !== String(doc.pledge)) {
    throw httpError(400, "The pledge on a 1:1 can't change. Delete it and log it again.");
  }
  const { additional, ...values } = cleanEntry(req.body, doc.type);
  const virtualStatus = values.mode === 'virtual' ? (doc.mode === 'virtual' ? doc.virtualStatus : 'pending') : null;
  const saved = await OneOnOne.findOneAndUpdate(
    { _id: doc._id, brother: req.user.id, updatedAt: doc.updatedAt },
    {
      $set: { ...values, virtualStatus, ...(additional && { additional }) },
      ...(!additional && { $unset: { additional: 1 } }),
    },
    { new: true }
  )
    .populate('pledge', 'firstName lastName')
    .lean();
  if (!saved) throw httpError(409, 'This 1:1 changed in another tab. Reload and try again.');
  res.status(200).json({ error: false, data: presentEntry(saved, week) });
});

const deleteEntry = handle('Removing 1:1', async (req, res) => {
  const { doc } = await loadOwn(req);
  await OneOnOne.deleteOne({ _id: doc._id, brother: req.user.id });
  res.status(200).json({ error: false });
});

const myProgress = handle('Loading your progress', async (req, res) => {
  if (req.user.role !== 'pledge') throw httpError(403, 'This page is for pledges.');
  const term = await activeTerm();
  if (!term) return res.status(200).json({ error: false, data: { term: null } });
  const withSummaries = await isEnabled('aiSummaries', req.user);
  res.status(200).json({ error: false, data: await pledgeView(term, req.user.id, { withSummaries }) });
});

const metList = handle('Loading 1:1s', async (req, res) => {
  const term = await activeTerm();
  if (!term) return res.status(200).json({ error: false, data: { ids: [] } });
  const asPledge = req.user.role === 'pledge';
  const filter = { term: term._id, brother: asPledge ? { $ne: null } : req.user.id, virtualStatus: { $ne: 'rejected' } };
  if (asPledge) filter.pledge = req.user.id;
  const ids = await OneOnOne.distinct(asPledge ? 'brother' : 'pledge', filter);
  res.status(200).json({ error: false, data: { ids: ids.map(String) } });
});

const rubric = (req, res) => res.status(200).json({ error: false, data: { sections: SECTIONS, labels: SCORE_LABELS } });

module.exports = { listPledges, currentWeek, createEntry, listMine, updateEntry, deleteEntry, myProgress, metList, rubric, presentEntry };
