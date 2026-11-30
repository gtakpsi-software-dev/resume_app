const mongoose = require('mongoose');

const feedbackSummarySchema = new mongoose.Schema(
  {
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackTerm', required: true },
    week: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackWeek', required: true },
    pledge: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    strengths: [String],
    improve: [String],
    overall: String,
    basedOn: Number,
    model: String,
    generatedAt: Date,
  },
  { timestamps: true }
);

feedbackSummarySchema.index({ week: 1, pledge: 1 }, { unique: true });
feedbackSummarySchema.index({ term: 1, pledge: 1 });

module.exports = mongoose.model('FeedbackSummary', feedbackSummarySchema);
