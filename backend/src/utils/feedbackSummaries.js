const { User, OneOnOne, FeedbackSummary } = require('../models');
const { MIN_SAMPLE } = require('./feedbackProgress');
const { summarize, isConfigured, SummaryError } = require('./feedbackSummary');
const { fullName } = require('./feedbackData');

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

const runSummaries = async (term, week) => {
  const docs = await OneOnOne.find({ week: week._id, brother: { $ne: null }, purgedAt: null, virtualStatus: { $ne: 'rejected' } })
    .select('pledge type notes additional')
    .lean();
  const activePledges = await User.find({ role: 'pledge', isActive: true }).select('_id').lean();
  const notesBy = new Map(activePledges.map((p) => [String(p._id), []]));
  docs.forEach((doc) => {
    const block = noteBlock(doc);
    if (!notesBy.has(String(doc.pledge))) notesBy.set(String(doc.pledge), []);
    if (block) notesBy.get(String(doc.pledge)).push(block);
  });
  const names = new Map(
    (await User.find({ _id: { $in: [...notesBy.keys()] } }).select('firstName lastName').lean()).map((u) => [String(u._id), fullName(u)])
  );

  const generated = [];
  const skipped = [];
  const skip = (pledgeId, reason) => skipped.push({ pledgeId, name: names.get(pledgeId) || null, reason });

  for (const [pledgeId, notes] of notesBy) {
    if (notes.length < MIN_SAMPLE) {
      skip(pledgeId, `Needs at least ${MIN_SAMPLE} 1:1s with notes this week.`);
      continue;
    }
    if (!isConfigured()) {
      skip(pledgeId, "AI summaries aren't set up");
      continue;
    }
    try {
      const summary = await summarize(notes);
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
