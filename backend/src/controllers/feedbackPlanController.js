const mongoose = require('mongoose');
const { User, FeedbackTerm, FeedbackWeek, FeedbackAdjustment, OneOnOne } = require('../models');
const { handle, inTransaction } = require('./alumniEditController');
const { TYPES } = require('../utils/feedbackRubric');
const { httpError, requireActiveTerm, termWeeks, presentTerm, presentWeek } = require('../utils/feedbackData');
const { isTimezone, parseDate, parseTime, storedDate, deadlineFor } = require('../utils/feedbackTime');

const QUOTA_MAX = 20;
const LABEL_MAX = 60;
const NOTE_MAX = 300;
const DUPLICATE_KEY = 11000;
const TERMS = ['Spring', 'Fall'];

const isId = (id) => mongoose.isObjectIdOrHexString(id);
const text = (value) => (typeof value === 'string' ? value.trim() : '');

const cleanQuota = (raw, label = 'Quota') => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw httpError(400, `${label} needs a number for each 1:1 type.`);
  return Object.fromEntries(
    TYPES.map((type) => {
      const value = raw[type] ?? 0;
      if (!Number.isInteger(value) || value < 0 || value > QUOTA_MAX) {
        throw httpError(400, `${label}: ${type} must be a whole number from 0 to ${QUOTA_MAX}.`);
      }
      return [type, value];
    })
  );
};

const cleanSettings = (body) => {
  const set = {};
  if (body.carryOver !== undefined) {
    if (typeof body.carryOver !== 'boolean') throw httpError(400, 'Carry-over must be on or off.');
    set.carryOver = body.carryOver;
  }
  if (body.deadlineWeekday !== undefined) {
    if (!Number.isInteger(body.deadlineWeekday) || body.deadlineWeekday < 0 || body.deadlineWeekday > 6) {
      throw httpError(400, 'Pick a deadline day.');
    }
    set.deadlineWeekday = body.deadlineWeekday;
  }
  if (body.deadlineTime !== undefined) {
    if (!parseTime(body.deadlineTime)) throw httpError(400, 'Deadline time must look like 12:00.');
    set.deadlineTime = body.deadlineTime.trim();
  }
  if (body.timezone !== undefined) {
    if (!isTimezone(body.timezone)) throw httpError(400, 'Unknown time zone.');
    set.timezone = body.timezone;
  }
  return set;
};

const listTerms = handle('Loading semesters', async (req, res) => {
  const terms = await FeedbackTerm.find().sort({ year: -1, term: 1 }).lean();
  res.status(200).json({ error: false, data: terms.map(presentTerm) });
});

const createTerm = handle('Creating semester', async (req, res) => {
  if (!TERMS.includes(req.body.term)) throw httpError(400, 'Choose Fall or Spring.');
  const year = req.body.year;
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw httpError(400, 'Enter the year.');
  const settings = cleanSettings(req.body);
  const active = !(await FeedbackTerm.exists({ active: true }));
  try {
    const term = await FeedbackTerm.create({ term: req.body.term, year, ...settings, active, createdBy: req.user.id });
    res.status(201).json({ error: false, data: presentTerm(term.toObject()) });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) throw httpError(409, `${req.body.term} ${year} already has a plan.`);
    throw error;
  }
});

const loadTerm = async (id) => {
  if (!isId(id)) throw httpError(404, 'Semester not found.');
  const term = await FeedbackTerm.findById(id).lean();
  if (!term) throw httpError(404, 'Semester not found.');
  return term;
};

const updateTerm = handle('Saving semester', async (req, res) => {
  const term = await loadTerm(req.params.id);
  const set = cleanSettings(req.body);
  if (!Object.keys(set).length) throw httpError(400, 'Nothing to change.');
  const saved = await FeedbackTerm.findByIdAndUpdate(term._id, { $set: set }, { new: true }).lean();
  res.status(200).json({ error: false, data: presentTerm(saved) });
});

const activateTerm = handle('Switching semester', async (req, res) => {
  const term = await loadTerm(req.params.id);
  await inTransaction(async (session) => {
    await FeedbackTerm.updateMany({ active: true, _id: { $ne: term._id } }, { $set: { active: false } }, { session });
    await FeedbackTerm.updateOne({ _id: term._id }, { $set: { active: true } }, { session });
  });
  res.status(200).json({ error: false, data: presentTerm({ ...term, active: true }) });
});

const termFor = (id) => (id ? loadTerm(id) : requireActiveTerm());

const listWeeks = handle('Loading weeks', async (req, res) => {
  const term = await termFor(req.query.term);
  const weeks = await termWeeks(term._id);
  res.status(200).json({ error: false, data: { term: presentTerm(term), weeks: weeks.map(presentWeek) } });
});

const cleanLabel = (value) => {
  const label = text(value);
  if (!label || label.length > LABEL_MAX) throw httpError(400, `Give the week a name up to ${LABEL_MAX} characters.`);
  return label;
};

const cleanNote = (value) => {
  const note = text(value);
  if (note.length > NOTE_MAX) throw httpError(400, `Notes must be ${NOTE_MAX} characters or fewer.`);
  return note;
};

const cleanDeadline = (value) => {
  const deadline = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(deadline.getTime())) throw httpError(400, 'Deadline must be a date and time.');
  return deadline;
};

const singleWeek = (term, body) => {
  const chapter = parseDate(body.chapterDate);
  if (!chapter) throw httpError(400, 'Chapter date must look like 2026-10-08.');
  return {
    term: term._id,
    label: cleanLabel(body.label),
    chapterDate: storedDate(chapter),
    deadline: body.deadline === undefined ? deadlineFor(chapter, term) : cleanDeadline(body.deadline),
    quota: cleanQuota(body.quota, "This week's requirement"),
    note: cleanNote(body.note),
  };
};

const createWeeks = handle('Adding weeks', async (req, res) => {
  const term = await termFor(req.body.termId);
  const week = singleWeek(term, req.body);
  try {
    const created = await FeedbackWeek.create(week);
    res.status(201).json({ error: false, data: presentWeek(created.toObject()) });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) throw httpError(409, 'Another week already has that deadline.');
    throw error;
  }
});

const loadWeek = async (id) => {
  if (!isId(id)) throw httpError(404, 'Week not found.');
  const week = await FeedbackWeek.findById(id).lean();
  if (!week) throw httpError(404, 'Week not found.');
  return week;
};

const updateWeek = handle('Saving week', async (req, res) => {
  const week = await loadWeek(req.params.id);
  const term = await loadTerm(week.term);
  const set = {};
  if (req.body.label !== undefined) set.label = cleanLabel(req.body.label);
  if (req.body.note !== undefined) set.note = cleanNote(req.body.note);
  if (req.body.chapterDate !== undefined) {
    const chapter = parseDate(req.body.chapterDate);
    if (!chapter) throw httpError(400, 'Chapter date must look like 2026-10-08.');
    set.chapterDate = storedDate(chapter);
    if (req.body.deadline === undefined) set.deadline = deadlineFor(chapter, term);
  }
  if (req.body.deadline !== undefined) set.deadline = cleanDeadline(req.body.deadline);
  if (req.body.quota !== undefined) set.quota = cleanQuota(req.body.quota, "This week's requirement");
  if (!Object.keys(set).length) throw httpError(400, 'Nothing to change.');
  try {
    const saved = await FeedbackWeek.findByIdAndUpdate(week._id, { $set: set }, { new: true }).lean();
    res.status(200).json({ error: false, data: presentWeek(saved) });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) throw httpError(409, 'Another week already has that deadline.');
    throw error;
  }
});

const deleteWeek = handle('Removing week', async (req, res) => {
  const week = await loadWeek(req.params.id);
  if (await OneOnOne.exists({ week: week._id })) {
    throw httpError(409, "This week already has 1:1s logged, so it can't be removed. Change its dates instead.");
  }
  await FeedbackWeek.deleteOne({ _id: week._id });
  await FeedbackAdjustment.deleteMany({ week: week._id });
  res.status(200).json({ error: false });
});

const setAdjustment = handle('Saving adjustment', async (req, res) => {
  const week = await loadWeek(req.body.weekId);
  if (!isId(req.body.pledgeId)) throw httpError(400, 'Choose a pledge.');
  const pledge = await User.findOne({ _id: req.body.pledgeId, role: 'pledge' }).select('_id').lean();
  if (!pledge) throw httpError(404, 'Pledge not found.');
  if (req.body.quota === null) {
    await FeedbackAdjustment.deleteOne({ week: week._id, pledge: pledge._id });
    return res.status(200).json({ error: false, data: null });
  }
  const quota = cleanQuota(req.body.quota, 'Adjusted quota');
  const note = cleanNote(req.body.note);
  const saved = await FeedbackAdjustment.findOneAndUpdate(
    { week: week._id, pledge: pledge._id },
    { $set: { quota, note, by: req.user.id }, $setOnInsert: { term: week.term } },
    { new: true, upsert: true }
  ).lean();
  res.status(200).json({
    error: false,
    data: { weekId: saved.week, pledgeId: saved.pledge, quota: saved.quota, note: saved.note || '' },
  });
});

module.exports = {
  listTerms,
  createTerm,
  updateTerm,
  activateTerm,
  listWeeks,
  createWeeks,
  updateWeek,
  deleteWeek,
  setAdjustment,
};
