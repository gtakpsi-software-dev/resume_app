const mongoose = require('mongoose');

const brotherStarSchema = new mongoose.Schema(
  {
    pledge: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    brother: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

brotherStarSchema.index({ pledge: 1, brother: 1 }, { unique: true });
brotherStarSchema.index({ brother: 1 });

module.exports = mongoose.model('BrotherStar', brotherStarSchema);
