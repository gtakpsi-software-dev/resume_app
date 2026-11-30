const mongoose = require('mongoose');

const score = { type: Number, min: 1, max: 5 };

const ratingsSchema = new mongoose.Schema(
  {
    email: { clarity: score, tone: score, structure: score, scheduling: score },
    content: { structure: score, intent: score, balance: score },
    delivery: { clarity: score, transitions: score, presence: score },
  },
  { _id: false }
);

const oneOnOneSchema = new mongoose.Schema(
  {
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackTerm', required: true },
    week: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedbackWeek', required: true },
    pledge: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    brother: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: ['networking', 'brotherhood', 'alumni'], required: true },
    onTime: Boolean,
    longEnough: Boolean,
    mode: { type: String, enum: ['in_person', 'virtual'], default: 'in_person' },
    virtualStatus: { type: String, enum: ['pending', 'approved', 'rejected', null], default: null },
    ratings: { type: ratingsSchema, default: undefined },
    notes: {
      type: new mongoose.Schema({ email: String, content: String, delivery: String }, { _id: false }),
      default: undefined,
    },
    additional: String,
    resumeReviewed: Boolean,
    coldCall: Boolean,
    emailAppropriate: { type: String, enum: ['yes', 'no'] },
    alumName: { type: String, trim: true },
    logNote: { type: String, trim: true },
    happenedAt: Date,
    loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    purgedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

oneOnOneSchema.index({ term: 1, pledge: 1 });
oneOnOneSchema.index({ term: 1, brother: 1 });
oneOnOneSchema.index(
  { week: 1, brother: 1, pledge: 1, type: 1 },
  { unique: true, partialFilterExpression: { brother: { $type: 'objectId' } } }
);

module.exports = mongoose.model('OneOnOne', oneOnOneSchema);
