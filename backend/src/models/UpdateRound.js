const mongoose = require('mongoose');

const updateRoundSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    expiresAt: { type: Date, required: true },
    closedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: String,
    linkCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UpdateRound', updateRoundSchema);
