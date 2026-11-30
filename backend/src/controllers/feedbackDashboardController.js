const mongoose = require('mongoose');
const {
  User,
  FeedbackTerm,
  FeedbackWeek,
  FeedbackAdjustment,
  FeedbackAggregate,
  FeedbackSummary,
  OneOnOne,
} = require('../models');
const { handle, inTransaction } = require('./alumniEditController');
const { progressFor, groupBy, counts } = require('../utils/feedbackProgress');
const { SECTIONS } = require('../utils/feedbackRubric');
const { parseDate, startOfDay } = require('../utils/feedbackTime');
const {
  PROGRESS_FIELDS,
  httpError,
  fullName,
  requireActiveTerm,
  termWeeks,
  weekFor,
  presentTerm,
  presentWeek,
  presentSummary,
  presentPledge,
  pledgeView,
} = require('../utils/feedbackData');
const { runSummaries } = require('../utils/feedbackSummaries');

const ALUM_MAX = 120;
const NOTE_MAX = 1000;

const isId = (id) => mongoose.isObjectIdOrHexString(id);
const text = (value) => (typeof value === 'string' ? value.trim() : '');

const termFor = async (id) => {
  if (!id) return requireActiveTerm();
  if (!isId(id)) throw httpError(404, 'Semester not found.');
  const term = await FeedbackTerm.findById(id).lean();
  if (!term) throw httpError(404, 'Semester not found.');
  return term;
};

const latestSummaries = (summaries, weeks) => {
  const order = new Map(weeks.map((w, i) => [String(w._id), i]));
  const latest = new Map();
  summaries.forEach((s) => {
    const id = String(s.pledge);
    const current = latest.get(id);
    if (!current || (order.get(String(s.week)) ?? -1) > (order.get(String(current.week)) ?? -1)) latest.set(id, s);
  });
  return latest;
};

const brotherCounts = async (docs) => {
  const brothers = await User.find({ role: { $in: ['brother', 'admin'] }, isActive: true })
    .select('firstName lastName')
    .lean();
  const tally = new Map();
  docs.filter((d) => d.brother && d.virtualStatus !== 'rejected').forEach((d) => {
    tally.set(String(d.brother), (tally.get(String(d.brother)) || 0) + 1);
  });
  return brothers
    .map((b) => ({ id: b._id, name: fullName(b), count: tally.get(String(b._id)) || 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

const dashboard = handle('Loading dashboard', async (req, res) => {
  const term = await termFor(req.query.term);
  const now = new Date();
  const [weeks, pledges, docs, adjustments, aggregates, summaries] = await Promise.all([
    termWeeks(term._id),
    User.find({ role: 'pledge', isActive: true }).select('firstName lastName photo pledgeClass').sort({ firstName: 1, lastName: 1 }).lean(),
    OneOnOne.find({ term: term._id }).select(PROGRESS_FIELDS).lean(),
    FeedbackAdjustment.find({ term: term._id }).lean(),
    FeedbackAggregate.find({ term: term._id }).lean(),
    FeedbackSummary.find({ term: term._id }).lean(),
  ]);
  const docsBy = groupBy(docs, 'pledge');
  const adjustmentsBy = groupBy(adjustments, 'pledge');
  const aggregatesBy = groupBy(aggregates, 'pledge');
  const latest = latestSummaries(summaries, weeks);

  const rows = pledges.map((pledge) => {
    const id = String(pledge._id);
    const progress = progressFor({
      term,
      weeks,
      docs: docsBy.get(id) || [],
      adjustments: adjustmentsBy.get(id) || [],
      aggregates: aggregatesBy.get(id) || [],
      now,
    });
    return {
      ...presentPledge(pledge),
      weeks: Object.fromEntries(progress.weeks.map(({ id: weekId, ...row }) => [weekId, row])),
      averages: { semester: progress.averages.semester },
      rates: progress.rates,
      summaryLatest: latest.has(id) ? presentSummary(latest.get(id)) : null,
    };
  });

  res.status(200).json({
    error: false,
    data: {
      term: presentTerm(term),
      currentWeekId: weekFor(weeks, now)?._id || null,
      weeks: weeks.map(presentWeek),
      pledges: rows,
      brothers: await brotherCounts(docs),
      pendingVirtual: docs.filter((d) => d.mode === 'virtual' && d.virtualStatus === 'pending').length,
    },
  });
});

const pledgeDetail = handle('Loading pledge', async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Pledge not found.');
  const pledge = await User.findById(req.params.id).select('firstName lastName photo pledgeClass role').lean();
  if (!pledge) throw httpError(404, 'Pledge not found.');
  const term = await termFor(req.query.term);
  const view = await pledgeView(term, pledge._id);
  res.status(200).json({ error: false, data: { pledge: presentPledge(pledge), ...view } });
});

const listVirtual = handle('Loading approvals', async (req, res) => {
  const term = await requireActiveTerm();
  const pending = await OneOnOne.find({ term: term._id, mode: 'virtual', virtualStatus: 'pending' })
    .select('pledge brother type createdAt')
    .populate('pledge', 'firstName lastName')
    .populate('brother', 'firstName lastName')
    .sort({ createdAt: 1 })
    .lean();
  res.status(200).json({
    error: false,
    data: pending.map((d) => ({
      id: d._id,
      pledge: { id: d.pledge?._id || null, name: fullName(d.pledge) },
      brother: { id: d.brother?._id || null, name: fullName(d.brother) },
      type: d.type,
      createdAt: d.createdAt,
    })),
  });
});

const decideVirtual = handle('Saving approval', async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, '1:1 not found.');
  if (typeof req.body.approve !== 'boolean') throw httpError(400, 'Approve or reject this 1:1.');
  const saved = await OneOnOne.findOneAndUpdate(
    { _id: req.params.id, mode: 'virtual', virtualStatus: 'pending' },
    { $set: { virtualStatus: req.body.approve ? 'approved' : 'rejected' } },
    { new: true }
  )
    .select('virtualStatus')
    .lean();
  if (!saved) {
    const exists = await OneOnOne.exists({ _id: req.params.id, mode: 'virtual' });
    throw httpError(exists ? 409 : 404, exists ? 'This 1:1 was already decided.' : '1:1 not found.');
  }
  res.status(200).json({ error: false, data: { id: saved._id, virtualStatus: saved.virtualStatus } });
});

const happenedAt = (value, term) => {
  if (value === undefined || value === null || value === '') return new Date();
  const day = parseDate(value);
  if (day) return startOfDay(day, term.timezone);
  const at = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(at.getTime())) throw httpError(400, 'Date must look like 2026-10-08.');
  return at;
};

const presentAlumniLog = (doc, weeks) => {
  const week = weeks.find((w) => String(w._id) === String(doc.week));
  return {
    id: doc._id,
    pledge: { id: doc.pledge?._id || doc.pledge, name: doc.pledge?._id ? fullName(doc.pledge) : null },
    alumName: doc.alumName,
    note: doc.logNote || '',
    date: doc.happenedAt || doc.createdAt,
    week: week ? { id: week._id, label: week.label } : null,
    loggedBy: doc.loggedBy?._id ? fullName(doc.loggedBy) : null,
  };
};

const logAlumni = handle('Logging alumni 1:1', async (req, res) => {
  if (!isId(req.body.pledgeId)) throw httpError(400, 'Choose a pledge.');
  const alumName = text(req.body.alumName);
  if (!alumName || alumName.length > ALUM_MAX) throw httpError(400, `Enter the alum's name (up to ${ALUM_MAX} characters).`);
  const note = text(req.body.note);
  if (note.length > NOTE_MAX) throw httpError(400, `Notes must be ${NOTE_MAX} characters or fewer.`);
  const term = await requireActiveTerm();
  const weeks = await termWeeks(term._id);
  const at = happenedAt(req.body.date, term);
  const week = weekFor(weeks, at);
  if (!week) throw httpError(409, 'That date is after the last week in the plan.');
  const pledge = await User.findOne({ _id: req.body.pledgeId, role: 'pledge' }).select('firstName lastName').lean();
  if (!pledge) throw httpError(404, 'Pledge not found.');
  const doc = await OneOnOne.create({
    term: term._id,
    week: week._id,
    pledge: pledge._id,
    brother: null,
    type: 'alumni',
    mode: 'in_person',
    alumName,
    logNote: note || undefined,
    happenedAt: at,
    loggedBy: req.user.id,
  });
  const loggedBy = await User.findById(req.user.id).select('firstName lastName').lean();
  res.status(201).json({ error: false, data: presentAlumniLog({ ...doc.toObject(), pledge, loggedBy }, weeks) });
});

const listAlumni = handle('Loading alumni 1:1s', async (req, res) => {
  const term = await requireActiveTerm();
  const [weeks, docs] = await Promise.all([
    termWeeks(term._id),
    OneOnOne.find({ term: term._id, type: 'alumni' })
      .select('pledge alumName logNote happenedAt createdAt week loggedBy')
      .populate('pledge', 'firstName lastName')
      .populate('loggedBy', 'firstName lastName')
      .sort({ happenedAt: -1 })
      .lean(),
  ]);
  res.status(200).json({ error: false, data: docs.map((d) => presentAlumniLog(d, weeks)) });
});

const deleteAlumni = handle('Removing alumni 1:1', async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Alumni 1:1 not found.');
  const result = await OneOnOne.deleteOne({ _id: req.params.id, type: 'alumni' });
  if (!result.deletedCount) throw httpError(404, 'Alumni 1:1 not found.');
  res.status(200).json({ error: false });
});

const summaryWeek = async (term, weekId) => {
  if (weekId) {
    if (!isId(weekId)) throw httpError(404, 'Week not found.');
    const week = await FeedbackWeek.findOne({ _id: weekId, term: term._id }).lean();
    if (!week) throw httpError(404, 'Week not found.');
    return week;
  }
  const weeks = await termWeeks(term._id);
  const closed = weeks.filter((w) => new Date(w.deadline) < new Date());
  if (!closed.length) throw httpError(409, 'No week has closed yet.');
  return closed[closed.length - 1];
};

const runSummariesNow = handle('Writing summaries', async (req, res) => {
  const term = await requireActiveTerm();
  const week = await summaryWeek(term, req.body.weekId);
  const result = await runSummaries(term, week);
  res.status(200).json({ error: false, data: { week: presentWeek(week), ...result } });
});

const listSummaries = handle('Loading summaries', async (req, res) => {
  const term = await requireActiveTerm();
  const week = await summaryWeek(term, req.query.weekId);
  const summaries = await FeedbackSummary.find({ week: week._id }).populate('pledge', 'firstName lastName photo pledgeClass').lean();
  res.status(200).json({
    error: false,
    data: {
      week: presentWeek(week),
      summaries: summaries
        .filter((s) => s.pledge)
        .map((s) => ({ pledge: presentPledge(s.pledge), ...presentSummary(s) })),
    },
  });
});

const ratingIncrements = (docs) => {
  const inc = { rated: docs.length };
  SECTIONS.forEach((s) => s.metrics.forEach((m) => {
    inc[`sums.${s.key}.${m.key}`] = docs.reduce((sum, d) => sum + (Number(d.ratings?.[s.key]?.[m.key]) || 0), 0);
  }));
  return inc;
};

const purgeTerm = handle('Clearing notes', async (req, res) => {
  const term = await termFor(req.params.id);
  const weeks = await termWeeks(term._id);
  if (weeks.some((w) => new Date(w.deadline) >= new Date())) {
    throw httpError(409, "This semester still has open weeks. Clear notes once it's over.");
  }
  const docs = await OneOnOne.find({ term: term._id, purgedAt: null }).select(PROGRESS_FIELDS).lean();
  const rated = docs.filter((d) => d.type === 'networking' && counts(d) && d.ratings);
  const groups = new Map();
  rated.forEach((d) => {
    const id = `${d.week}:${d.pledge}`;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(d);
  });
  await inTransaction(async (session) => {
    if (groups.size) {
      await FeedbackAggregate.bulkWrite(
        [...groups.values()].map((group) => ({
          updateOne: {
            filter: { week: group[0].week, pledge: group[0].pledge },
            update: { $inc: ratingIncrements(group), $setOnInsert: { term: term._id } },
            upsert: true,
          },
        })),
        { session }
      );
    }
    await OneOnOne.updateMany(
      { _id: { $in: docs.map((d) => d._id) } },
      { $set: { purgedAt: new Date() }, $unset: { ratings: 1, notes: 1, additional: 1 } },
      { session }
    );
  });
  res.status(200).json({ error: false, data: { purged: docs.length, aggregated: groups.size } });
});

module.exports = {
  dashboard,
  pledgeDetail,
  listVirtual,
  decideVirtual,
  logAlumni,
  listAlumni,
  deleteAlumni,
  runSummariesNow,
  listSummaries,
  purgeTerm,
};
