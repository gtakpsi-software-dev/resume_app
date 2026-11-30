const mongoose = require('mongoose');
const { quotaSchema } = require('./FeedbackTerm');

const feedbackWeekSchema = new mongoose.Schema(
  {
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackTerm', required: true },
    label: { type: String, required: true, trim: true },
    chapterDate: { type: Date, required: true },
    deadline: { type: Date, required: true },
    quota: { type: quotaSchema, default: null },
    note: { type: String, trim: true },
  },
  { timestamps: true }
);

feedbackWeekSchema.index({ term: 1, deadline: 1 }, { unique: true });

module.exports = mongoose.model('FeedbackWeek', feedbackWeekSchema);
