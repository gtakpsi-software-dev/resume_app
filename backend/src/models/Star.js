const mongoose = require('mongoose');

const STAR_KINDS = ['brother', 'alum'];

const starSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: STAR_KINDS, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

starSchema.index({ user: 1, kind: 1, target: 1 }, { unique: true });
starSchema.index({ kind: 1, target: 1 });

const Star = mongoose.model('Star', starSchema);

module.exports = Star;
module.exports.STAR_KINDS = STAR_KINDS;
