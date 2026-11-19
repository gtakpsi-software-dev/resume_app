const mongoose = require('mongoose');

const alumniSubmissionSchema = new mongoose.Schema(
  {
    link: { type: mongoose.Schema.Types.ObjectId, ref: 'AlumniUpdateLink', required: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    message: String,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    alum: { type: mongoose.Schema.Types.ObjectId, ref: 'Alumni', default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: String,
    reviewedAt: Date,
  },
  { timestamps: true }
);

alumniSubmissionSchema.index({ status: 1, createdAt: -1 });
alumniSubmissionSchema.index({ link: 1, status: 1 });
alumniSubmissionSchema.index({ link: 1, 'data.email': 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
alumniSubmissionSchema.index(
  { reviewedAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60, partialFilterExpression: { status: 'rejected' } }
);

module.exports = mongoose.model('AlumniSubmission', alumniSubmissionSchema);
