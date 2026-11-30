const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    major: {
      type: String,
      required: true,
      trim: true,
    },
    graduationYear: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    linkedin: {
      type: String,
      trim: true,
      default: '',
    },
    /** GridFS file ID - references the PDF in MongoDB (resumes.files / resumes.chunks) */
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'resumes.files',
    },
    uploadedBy: {
      type: String,
      required: true,
      default: 'admin',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    ownerSetByAdmin: {
      type: Boolean,
      default: false,
    },
    listed: {
      type: Boolean,
      default: true,
    },
    companies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
      },
    ],
    keywords: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Keyword',
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    rawText: {
      type: String,
    },
    embedding: {
      type: [Number],
      index: false,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster searches
resumeSchema.index({ major: 1, graduationYear: 1 });
resumeSchema.index({ companies: 1 });
resumeSchema.index({ keywords: 1 });
resumeSchema.index({ isActive: 1, deletedAt: 1 });
resumeSchema.index(
  { owner: 1 },
  { unique: true, partialFilterExpression: { owner: { $type: 'objectId' }, isActive: true } }
);

const Resume = mongoose.model('Resume', resumeSchema);

module.exports = Resume;
