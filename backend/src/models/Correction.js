const mongoose = require('mongoose');

const correctionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    field: { type: String, required: true },
    current: { type: String, default: '' },
    proposed: { type: String, default: '' },
    applied: { type: String, default: '' },
    note: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reason: { type: String, default: '' },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
    copiedAt: Date,
  },
  { timestamps: true }
);

correctionSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model('Correction', correctionSchema);
