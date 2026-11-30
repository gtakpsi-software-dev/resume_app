const mongoose = require('mongoose');
const { User, FeedbackTerm, FeedbackWeek, FeedbackAdjustment, OneOnOne } = require('../models');
const { handle, inTransaction } = require('./alumniEditController');
const { TYPES } = require('../utils/feedbackRubric');
const { httpError, requireActiveTerm, termWeeks, presentTerm, presentWeek } = require('../utils/feedbackData');
const { isTimezone, parseDate, parseTime, shiftDays, storedDate, deadlineFor } = require('../utils/feedbackTime');

const QUOTA_MAX = 20;
const MAX_WEEKS = 30;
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
  if (body.defaultQuota !== undefined) set.defaultQuota = cleanQuota(body.defaultQuota, 'Default quota');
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

const bulkWeeks = (term, body) => {
  const start = parseDate(body.startChapterDate);
  if (!start) throw httpError(400, 'First chapter date must look like 2026-10-08.');
  const count = body.count;
  if (!Number.isInteger(count) || count < 1 || count > MAX_WEEKS) throw httpError(400, `Make between 1 and ${MAX_WEEKS} weeks.`);
  const first = body.labelStart ?? 1;
  if (!Number.isInteger(first) || first < 0 || first > 99) throw httpError(400, 'Starting chapter number must be 0 to 99.');
  const prefix = body.labelPrefix === undefined ? 'Chapter' : cleanLabel(body.labelPrefix);
  return Array.from({ length: count }, (_, i) => {
    const chapter = shiftDays(start, 7 * i);
    return { term: term._id, label: `${prefix} ${first + i}`, chapterDate: storedDate(chapter), deadline: deadlineFor(chapter, term) };
  });
};

const singleWeek = (term, body) => {
  const chapter = parseDate(body.chapterDate);
  if (!chapter) throw httpError(400, 'Chapter date must look like 2026-10-08.');
  return {
    term: term._id,
    label: cleanLabel(body.label),
    chapterDate: storedDate(chapter),
    deadline: body.deadline === undefined ? deadlineFor(chapter, term) : cleanDeadline(body.deadline),
    quota: body.quota == null ? null : cleanQuota(body.quota, 'Week quota'),
    note: cleanNote(body.note),
  };
};

const createWeeks = handle('Adding weeks', async (req, res) => {
  const term = await termFor(req.body.termId);
  const planned = req.body.startChapterDate !== undefined ? bulkWeeks(term, req.body) : [singleWeek(term, req.body)];
  const taken = new Set((await termWeeks(term._id)).map((w) => new Date(w.deadline).getTime()));
  const fresh = planned.filter((w) => !taken.has(w.deadline.getTime()));
  if (!fresh.length) throw httpError(409, 'Those weeks are already in the plan.');
  const created = await FeedbackWeek.insertMany(fresh, { ordered: false }).catch((error) => {
    if (error.code !== DUPLICATE_KEY && !error.writeErrors?.every((e) => e.code === DUPLICATE_KEY)) throw error;
    return error.insertedDocs || [];
  });
  res.status(201).json({
    error: false,
    data: { created: created.map((w) => presentWeek(w.toObject ? w.toObject() : w)), skipped: planned.length - created.length },
  });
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
  if (req.body.quota !== undefined) set.quota = req.body.quota === null ? null : cleanQuota(req.body.quota, 'Week quota');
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
