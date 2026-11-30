const mongoose = require('mongoose');

const feedbackAggregateSchema = new mongoose.Schema(
  {
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackTerm', required: true },
    week: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackWeek', required: true },
    pledge: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rated: Number,
    sums: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true, minimize: false }
);

feedbackAggregateSchema.index({ week: 1, pledge: 1 }, { unique: true });
feedbackAggregateSchema.index({ term: 1 });

module.exports = mongoose.model('FeedbackAggregate', feedbackAggregateSchema);
