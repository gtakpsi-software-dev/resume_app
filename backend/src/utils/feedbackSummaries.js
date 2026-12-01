const { User, OneOnOne, FeedbackSummary } = require('../models');
const { MIN_SAMPLE } = require('./feedbackProgress');
const { summarize, isConfigured, SummaryError } = require('./feedbackSummary');
const { fullName } = require('./feedbackData');
const { isEnabled } = require('./features');

const NOTE_LABELS = [
  ['email', 'Email'],
  ['content', 'Content'],
  ['delivery', 'Delivery'],
];

const noteBlock = (doc) => {
  const parts = NOTE_LABELS.map(([key, label]) => (doc.notes?.[key] ? `${label}: ${doc.notes[key]}` : null)).filter(Boolean);
  if (doc.additional) parts.push(`${doc.type === 'brotherhood' ? 'Brotherhood 1:1' : 'Other'}: ${doc.additional}`);
  return parts.join('\n');
};

const SYSTEM_VIEWER = { role: 'admin' };

const runSummaries = async (term, week) => {
  if (!(await isEnabled('aiSummaries', SYSTEM_VIEWER))) {
    return { configured: false, reason: 'AI summaries are turned off in Features.', generated: [], skipped: [] };
  }
  const docs = await OneOnOne.find({ week: week._id, brother: { $ne: null }, virtualStatus: { $ne: 'rejected' } })
    .select('pledge brother type notes additional')
    .lean();
  const activePledges = await User.find({ role: 'pledge', isActive: true }).select('_id').lean();
  const notesBy = new Map(activePledges.map((p) => [String(p._id), []]));
  docs.forEach((doc) => {
    const block = noteBlock(doc);
    if (!notesBy.has(String(doc.pledge))) notesBy.set(String(doc.pledge), []);
    if (block) notesBy.get(String(doc.pledge)).push({ brother: String(doc.brother), block });
  });
  const members = await User.find({}).select('firstName lastName').lean();
  const memberNames = members.map(fullName);
  const names = new Map(members.map((u) => [String(u._id), fullName(u)]));

  const generated = [];
  const skipped = [];
  const skip = (pledgeId, reason) => skipped.push({ pledgeId, name: names.get(pledgeId) || null, reason });

  for (const [pledgeId, entries] of notesBy) {
    if (new Set(entries.map((entry) => entry.brother)).size < MIN_SAMPLE) {
      skip(pledgeId, `Needs notes from at least ${MIN_SAMPLE} different brothers this week.`);
      continue;
    }
    const notes = entries.map((entry) => entry.block);
    if (!isConfigured()) {
      skip(pledgeId, "AI summaries aren't set up");
      continue;
    }
    try {
      const summary = await summarize(notes, { names: memberNames });
      await FeedbackSummary.findOneAndUpdate(
        { week: week._id, pledge: pledgeId },
        {
          $set: {
            term: term._id,
            strengths: summary.strengths,
            improve: summary.improve,
            overall: summary.overall,
            basedOn: notes.length,
            model: summary.model,
            generatedAt: new Date(),
          },
        },
        { upsert: true }
      );
      generated.push({ pledgeId, name: names.get(pledgeId) || null, basedOn: notes.length });
    } catch (error) {
      if (!(error instanceof SummaryError)) console.error('Feedback summary save error:', error);
      skip(pledgeId, error instanceof SummaryError ? error.reason : 'Summary failed.');
    }
  }
  return { configured: isConfigured(), generated, skipped };
};

module.exports = { runSummaries };
