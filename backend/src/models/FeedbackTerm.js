const mongoose = require('mongoose');

const quotaSchema = new mongoose.Schema(
  {
    networking: { type: Number, min: 0, default: 0 },
    brotherhood: { type: Number, min: 0, default: 0 },
    alumni: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const feedbackTermSchema = new mongoose.Schema(
  {
    term: { type: String, enum: ['Spring', 'Fall'], required: true },
    year: { type: Number, required: true },
    active: { type: Boolean, default: false },
    carryOver: { type: Boolean, default: false },
    defaultQuota: { type: quotaSchema, default: () => ({}) },
    deadlineWeekday: { type: Number, min: 0, max: 6, default: 4 },
    deadlineTime: { type: String, default: '12:00' },
    timezone: { type: String, default: 'America/New_York' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

feedbackTermSchema.index({ term: 1, year: 1 }, { unique: true });
feedbackTermSchema.index({ active: 1 }, { unique: true, partialFilterExpression: { active: true } });

module.exports = mongoose.model('FeedbackTerm', feedbackTermSchema);
module.exports.quotaSchema = quotaSchema;
