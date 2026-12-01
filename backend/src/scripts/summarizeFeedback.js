const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/database');
const { FeedbackTerm, FeedbackWeek } = require('../models');
const { runSummaries } = require('../utils/feedbackSummaries');

const pickWeek = async (term, weekId) => {
  if (weekId) return FeedbackWeek.findOne({ _id: weekId, term: term._id }).lean();
  return FeedbackWeek.findOne({ term: term._id, deadline: { $lt: new Date() } }).sort({ deadline: -1 }).lean();
};

const run = async () => {
  await connectDB();
  const term = await FeedbackTerm.findOne({ active: true }).lean();
  if (!term) throw new Error('No active 1:1 semester.');
  const weekArg = process.argv.find((arg) => arg.startsWith('--week='));
  const week = await pickWeek(term, weekArg && weekArg.slice('--week='.length));
  if (!week) throw new Error('No closed week to summarize.');
  const { configured, reason, generated, skipped } = await runSummaries(term, week);
  if (!configured) console.log(reason || 'ANTHROPIC_API_KEY is not set, so no summaries were written.');
  console.log(`${week.label}: wrote ${generated.length} summaries, skipped ${skipped.length}.`);
  skipped.forEach((s) => console.log(`  skipped ${s.name || s.pledgeId}: ${s.reason}`));
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
