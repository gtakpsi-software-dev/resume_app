const mongoose = require('mongoose');

const alumniChangeSchema = new mongoose.Schema(
  {
    alum: { type: mongoose.Schema.Types.ObjectId, ref: 'Alumni', required: true },
    action: { type: String, enum: ['created', 'updated', 'archived', 'restored', 'verified', 'graduated'], required: true },
    changes: [
      {
        _id: false,
        field: String,
        from: mongoose.Schema.Types.Mixed,
        to: mongoose.Schema.Types.Mixed,
      },
    ],
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    source: { type: String, enum: ['editor', 'form', 'verify', 'graduate'], default: 'editor' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

alumniChangeSchema.index({ alum: 1, createdAt: -1 });

module.exports = mongoose.model('AlumniChange', alumniChangeSchema);
