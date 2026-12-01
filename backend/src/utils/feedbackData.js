const { User, FeedbackTerm, FeedbackWeek, FeedbackAdjustment, FeedbackSummary, OneOnOne } = require('../models');
const { progressFor, isRejected } = require('./feedbackProgress');
const { dateOnly, dateString } = require('./feedbackTime');
const { photoUrl } = require('./photoUrl');
const { pledgeClassLabel } = require('./pledgeClass');

const PROGRESS_FIELDS = 'week pledge brother type mode virtualStatus onTime longEnough ratings';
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
  const [docs, adjustments] = await Promise.all([
    OneOnOne.find({ term: termId, pledge: pledgeId }).select(PROGRESS_FIELDS).lean(),
    FeedbackAdjustment.find({ term: termId, pledge: pledgeId }).lean(),
  ]);
  return { docs, adjustments };
};

const metByWeek = async (docs) => {
  const logged = docs.filter((d) => d.brother && !isRejected(d));
  const brothers = await User.find({ _id: { $in: [...new Set(logged.map((d) => String(d.brother)))] } })
    .select('firstName lastName photo isActive')
    .lean();
  const byId = new Map(brothers.map((b) => [String(b._id), b]));
  const weeks = new Map();
  logged.forEach((d) => {
    const brother = byId.get(String(d.brother));
    if (!brother) return;
    const week = String(d.week);
    if (!weeks.has(week)) weeks.set(week, new Map());
    const people = weeks.get(week);
    const entry = people.get(String(brother._id)) || {
      id: brother._id,
      name: fullName(brother),
      photoUrl: brother.isActive ? photoUrl(brother) : null,
      types: [],
    };
    if (!entry.types.includes(d.type)) entry.types.push(d.type);
    people.set(String(brother._id), entry);
  });
  return new Map([...weeks].map(([week, people]) => [week, [...people.values()].sort((a, b) => a.name.localeCompare(b.name))]));
};

const pledgeView = async (term, pledgeId, { now = new Date(), withRates = false, withSummaries = true } = {}) => {
  const weeks = await termWeeks(term._id);
  const [inputs, summaries] = await Promise.all([
    pledgeInputs(term._id, pledgeId),
    withSummaries ? FeedbackSummary.find({ term: term._id, pledge: pledgeId }).lean() : [],
  ]);
  const progress = progressFor({ term, weeks, ...inputs, now });
  const met = await metByWeek(inputs.docs);
  const summaryBy = new Map(summaries.map((s) => [String(s.week), s]));
  return {
    term: presentTerm(term),
    currentWeekId: weekFor(weeks, now)?._id || null,
    weeks: weeks.map((week, i) => {
      const { id, ...row } = progress.weeks[i];
      const summary = row.closed && summaryBy.get(id);
      return {
        ...presentWeek(week),
        ...row,
        scores: row.closed ? progress.scores.get(id) || null : null,
        summary: summary ? presentSummary(summary) : null,
        brothersMet: met.get(id) || [],
      };
    }),
    trend: progress.trend,
    ...(withRates && { rates: progress.rates }),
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
