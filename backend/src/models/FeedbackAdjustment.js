const mongoose = require('mongoose');
const { quotaSchema } = require('./FeedbackTerm');

const feedbackAdjustmentSchema = new mongoose.Schema(
  {
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackTerm', required: true },
    week: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackWeek', required: true },
    pledge: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    quota: { type: quotaSchema, required: true },
    note: { type: String, trim: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

feedbackAdjustmentSchema.index({ week: 1, pledge: 1 }, { unique: true });

module.exports = mongoose.model('FeedbackAdjustment', feedbackAdjustmentSchema);
