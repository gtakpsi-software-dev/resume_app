const { User, OneOnOne, FeedbackSummary, FeedbackAdjustment, AlumniSubmission } = require('../models');
const { isOpenNow } = require('../utils/memberTerm');
const { handle } = require('./alumniEditController');
const { stats: verifyStats } = require('./alumniVerifyController');
const { progressFor, groupBy } = require('../utils/feedbackProgress');
const { activeTerm, termWeeks, weekFor, presentWeek, presentPledge, pledgeView, PROGRESS_FIELDS } = require('../utils/feedbackData');
const { graduatesBy } = require('../utils/graduation');
const { isEnabled } = require('../utils/features');
const { currentPledgeClass, samePledgeClass } = require('../utils/pledgeClass');

const PLEDGE_FIELDS = 'firstName lastName photo pledgeClass';
const MINE_SHOWN = 8;

const weekSnapshot = (week) => week && {
  id: week.id,
  label: week.label,
  deadline: week.deadline,
  required: week.required,
  counted: week.counted,
  carriedIn: week.carriedIn,
  pending: week.pending,
  status: week.status,
};

const pledgeCard = async (term, userId, withSummaries) => {
  if (!term) return { term: null };
  const view = await pledgeView(term, userId, { withSummaries });
  const current = view.weeks.find((w) => String(w.id) === String(view.currentWeekId));
  const last = [...view.weeks].reverse().find((w) => w.closed);
  return {
    term: view.term,
    current: weekSnapshot(current),
    lastWeek: last
      ? {
          id: last.id,
          label: last.label,
          scores: last.scores && Object.fromEntries(Object.entries(last.scores).map(([k, v]) => [k, { avg: v.avg, n: v.n }])),
          hasSummary: Boolean(last.summary),
        }
      : null,
  };
};

const openNow = async (userId, now) => isOpenNow(await User.findById(userId).select('oneOnOneOptIn').lean(), now);

const brotherCard = async (term, userId, now) => {
  const openToOneOnOnes = await openNow(userId, now);
  if (!term) return { term: null, openToOneOnOnes };
  const weeks = await termWeeks(term._id);
  const week = weekFor(weeks, now);
  const [semesterTotal, thisWeek] = await Promise.all([
    OneOnOne.countDocuments({ term: term._id, brother: userId, virtualStatus: { $ne: 'rejected' } }),
    week
      ? OneOnOne.find({ week: week._id, brother: userId }).select('pledge type mode virtualStatus createdAt').populate('pledge', PLEDGE_FIELDS).sort({ createdAt: -1 }).lean()
      : [],
  ]);
  return {
    term: { id: term._id, label: `${term.term} ${term.year}` },
    openToOneOnOnes,
    week: week ? { id: week._id, label: week.label, deadline: week.deadline } : null,
    mineThisWeek: thisWeek.length,
    semesterTotal,
    thisWeek: thisWeek.slice(0, MINE_SHOWN).map((doc) => ({
      id: doc._id,
      type: doc.type,
      pending: doc.virtualStatus === 'pending',
      pledge: doc.pledge ? presentPledge(doc.pledge) : null,
    })),
  };
};

const pledgeEdCard = async (term, now, withSummaries) => {
  if (!term) return { term: null };
  const weeks = await termWeeks(term._id);
  const week = weekFor(weeks, now);
  const lastClosed = [...weeks].reverse().find((w) => new Date(w.deadline) < now) || null;
  const [pledges, docs, adjustments, pendingVirtual, summaries] = await Promise.all([
    User.find({ role: 'pledge', isActive: true }).select(PLEDGE_FIELDS).sort({ firstName: 1, lastName: 1 }).lean(),
    OneOnOne.find({ term: term._id }).select(PROGRESS_FIELDS).lean(),
    FeedbackAdjustment.find({ term: term._id }).lean(),
    OneOnOne.countDocuments({ term: term._id, mode: 'virtual', virtualStatus: 'pending' }),
    lastClosed && withSummaries ? FeedbackSummary.countDocuments({ week: lastClosed._id }) : 0,
  ]);
  const docsBy = groupBy(docs, 'pledge');
  const adjustmentsBy = groupBy(adjustments, 'pledge');
  const index = week ? weeks.findIndex((w) => String(w._id) === String(week._id)) : -1;
  const rows = index < 0 ? [] : pledges.map((p) => {
    const id = String(p._id);
    const row = progressFor({ term, weeks, docs: docsBy.get(id) || [], adjustments: adjustmentsBy.get(id) || [], now }).weeks[index];
    const owed = Object.keys(row.required).reduce((sum, t) => sum + Math.max(0, row.required[t] - row.counted[t]), 0);
    return { ...presentPledge(p), owed, status: row.status, counted: row.counted, required: row.required };
  });
  const behind = rows.filter((r) => r.owed > 0).sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name));
  return {
    term: { id: term._id, label: `${term.term} ${term.year}` },
    week: week ? { id: week._id, label: week.label, deadline: week.deadline } : null,
    pledges: pledges.length,
    behind,
    onTrack: rows.length - behind.length,
    pendingVirtual,
    lastClosed: lastClosed ? { ...presentWeek(lastClosed), summaries, summariesOn: withSummaries } : null,
  };
};

const alumniCard = async (userId) => {
  const [verify, pendingUpdates] = await Promise.all([
    verifyStats(userId),
    AlumniSubmission.countDocuments({ status: 'pending' }),
  ]);
  return {
    total: verify.total,
    fresh: verify.fresh,
    never: verify.never,
    freshDays: verify.freshDays,
    mine: verify.claims.find((c) => c.mine)?.count || 0,
    pendingUpdates,
  };
};

const adminCard = async (now) => {
  const people = await User.find({ isActive: true }).select('role password pledgeClass graduation').lean();
  const current = currentPledgeClass(now);
  const pledges = people.filter((p) => p.role === 'pledge');
  const brothers = people.filter((p) => p.role !== 'pledge');
  return {
    pledges: pledges.length,
    brothers: brothers.length,
    notSignedUp: people.filter((p) => !p.password).length,
    currentPledges: pledges.filter((p) => samePledgeClass(p.pledgeClass, current)).length,
    olderPledges: pledges.filter((p) => !samePledgeClass(p.pledgeClass, current)).length,
    graduatesDue: brothers.filter((b) => b.graduation?.term && graduatesBy(b.graduation, now)).length,
  };
};

const home = handle('Loading your dashboard', async (req, res) => {
  const now = new Date();
  const { id, role, canEditAlumni, canPledgeEd } = req.user;
  const isPledge = role === 'pledge';
  const term = await activeTerm();
  const withSummaries = await isEnabled('aiSummaries', req.user);
  const [pledge, brother, pledgeEd, alumni, admin] = await Promise.all([
    isPledge ? pledgeCard(term, id, withSummaries) : null,
    isPledge ? null : brotherCard(term, id, now),
    canPledgeEd ? pledgeEdCard(term, now, withSummaries) : null,
    canEditAlumni ? alumniCard(id) : null,
    role === 'admin' ? adminCard(now) : null,
  ]);
  res.status(200).json({
    error: false,
    data: {
      roles: { pledge: isPledge, brother: !isPledge, pledgeEd: Boolean(canPledgeEd), alumni: Boolean(canEditAlumni), admin: role === 'admin' },
      ...(pledge && { pledge }),
      ...(brother && { brother }),
      ...(pledgeEd && { pledgeEd }),
      ...(alumni && { alumni }),
      ...(admin && { admin }),
    },
  });
});

module.exports = { home };
