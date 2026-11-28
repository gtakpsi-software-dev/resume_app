const mongoose = require('mongoose');

const alumniSubmissionSchema = new mongoose.Schema(
  {
    link: { type: mongoose.Schema.Types.ObjectId, ref: 'AlumniUpdateLink', required: true },
    round: { type: mongoose.Schema.Types.ObjectId, ref: 'UpdateRound' },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    basedOn: { type: mongoose.Schema.Types.Mixed, default: null },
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
  { link: 1 },
  { unique: true, name: 'one_pending_per_personal_link', partialFilterExpression: { status: 'pending', round: { $exists: true } } }
);
alumniSubmissionSchema.index(
  { reviewedAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60, partialFilterExpression: { status: 'rejected' } }
);

module.exports = mongoose.model('AlumniSubmission', alumniSubmissionSchema);
