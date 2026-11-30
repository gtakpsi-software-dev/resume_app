const { FeedbackTerm, FeedbackWeek, FeedbackAdjustment, FeedbackAggregate, FeedbackSummary, OneOnOne } = require('../models');
const { progressFor } = require('./feedbackProgress');
const { dateOnly, dateString } = require('./feedbackTime');
const { photoUrl } = require('./photoUrl');
const { pledgeClassLabel } = require('./pledgeClass');

const PROGRESS_FIELDS = 'week pledge brother type mode virtualStatus onTime longEnough ratings purgedAt';
const NO_PLAN = "Pledge eds haven't set up this semester's 1:1 plan yet.";

const httpError = (status, message) => Object.assign(new Error(message), { status });
const fullName = (user) => (user ? `${user.firstName} ${user.lastName}` : 'Former member');

const activeTerm = () => FeedbackTerm.findOne({ active: true }).lean();

const requireActiveTerm = async () => {
  const term = await activeTerm();
  if (!term) throw httpError(409, NO_PLAN);
  return term;
};

const termWeeks = (termId) => FeedbackWeek.find({ term: termId }).sort({ deadline: 1 }).lean();

const weekFor = (weeks, instant) => weeks.find((w) => new Date(w.deadline) >= instant) || null;

const presentTerm = (term) =>
  term && {
    id: term._id,
    term: term.term,
    year: term.year,
    label: `${term.term} ${term.year}`,
    active: Boolean(term.active),
    carryOver: Boolean(term.carryOver),
    defaultQuota: {
      networking: term.defaultQuota?.networking || 0,
      brotherhood: term.defaultQuota?.brotherhood || 0,
      alumni: term.defaultQuota?.alumni || 0,
    },
    deadlineWeekday: term.deadlineWeekday,
    deadlineTime: term.deadlineTime,
    timezone: term.timezone,
  };

const presentWeek = (week) => ({
  id: week._id,
  label: week.label,
  chapterDate: dateString(dateOnly(week.chapterDate)),
  deadline: week.deadline,
  quota: week.quota
    ? { networking: week.quota.networking || 0, brotherhood: week.quota.brotherhood || 0, alumni: week.quota.alumni || 0 }
    : null,
  note: week.note || '',
});

const presentSummary = (summary) => ({
  weekId: summary.week,
  strengths: summary.strengths || [],
  improve: summary.improve || [],
  overall: summary.overall || '',
  basedOn: summary.basedOn || 0,
  generatedAt: summary.generatedAt,
});

const presentPledge = (user) => ({
  id: user._id,
  name: fullName(user),
  photoUrl: photoUrl(user),
  pledgeClass: pledgeClassLabel(user.pledgeClass),
});

const pledgeInputs = async (termId, pledgeId) => {
  const [docs, adjustments, aggregates] = await Promise.all([
    OneOnOne.find({ term: termId, pledge: pledgeId }).select(PROGRESS_FIELDS).lean(),
    FeedbackAdjustment.find({ term: termId, pledge: pledgeId }).lean(),
    FeedbackAggregate.find({ term: termId, pledge: pledgeId }).lean(),
  ]);
  return { docs, adjustments, aggregates };
};

const pledgeView = async (term, pledgeId, now = new Date()) => {
  const weeks = await termWeeks(term._id);
  const [inputs, summaries] = await Promise.all([
    pledgeInputs(term._id, pledgeId),
    FeedbackSummary.find({ term: term._id, pledge: pledgeId }).lean(),
  ]);
  const progress = progressFor({ term, weeks, ...inputs, now });
  const order = new Map(weeks.map((w, i) => [String(w._id), i]));
  return {
    term: presentTerm(term),
    currentWeekId: weekFor(weeks, now)?._id || null,
    weeks: weeks.map((week, i) => {
      const { id, ...row } = progress.weeks[i];
      return { ...presentWeek(week), ...row };
    }),
    averages: progress.averages,
    rates: progress.rates,
    summaries: summaries
      .sort((a, b) => (order.get(String(a.week)) ?? 0) - (order.get(String(b.week)) ?? 0))
      .map(presentSummary),
  };
};

module.exports = {
  NO_PLAN,
  PROGRESS_FIELDS,
  httpError,
  fullName,
  activeTerm,
  requireActiveTerm,
  termWeeks,
  weekFor,
  presentTerm,
  presentWeek,
  presentSummary,
  presentPledge,
  pledgeView,
};
