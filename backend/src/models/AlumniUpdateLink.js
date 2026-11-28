const mongoose = require('mongoose');

const alumniUpdateLinkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: String,
    submissions: { type: Number, default: 0 },
    alum: { type: mongoose.Schema.Types.ObjectId, ref: 'Alumni', default: null },
    round: { type: mongoose.Schema.Types.ObjectId, ref: 'UpdateRound', default: null },
    openedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

alumniUpdateLinkSchema.index({ round: 1 });

module.exports = mongoose.model('AlumniUpdateLink', alumniUpdateLinkSchema);
