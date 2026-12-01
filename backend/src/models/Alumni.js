const mongoose = require('mongoose');
const { bigRef } = require('./bigRef');

const termYear = new mongoose.Schema(
  {
    year: Number,
    term: { type: String, enum: ['Spring', 'Summer', 'Fall', 'Winter', null] },
  },
  { _id: false }
);

const checkout = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    at: Date,
  },
  { _id: false }
);

const alumniSchema = new mongoose.Schema(
  {
    importKey: { type: String, required: true, unique: true },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    altName: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'retired', 'deceased'], default: 'active' },
    industry: String,
    industryRaw: String,
    company: String,
    position: String,
    email: String,
    phone: String,
    linkedin: String,
    graduation: termYear,
    major: String,
    majorRaw: String,
    pledgeClass: termYear,
    chapterRoles: String,
    city: String,
    region: String,
    possibleDuplicate: { type: Boolean, default: false },
    resume: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', default: null },
    family: { type: String, trim: true },
    big: { type: bigRef(), default: undefined },
    archivedAt: { type: Date, default: null },
    lastVerifiedAt: { type: Date, default: null },
    lastVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastVerifiedByName: String,
    checkout: { type: checkout, default: null },
    embedding: { type: [Number], select: false, default: undefined },
    embeddingKey: { type: String, select: false },
    embeddedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

alumniSchema.index({ status: 1, name: 1 });
alumniSchema.index({ updatedAt: -1 });
alumniSchema.index({ lastVerifiedAt: 1, name: 1 });
alumniSchema.index({ 'checkout.by': 1 });
alumniSchema.index({ embeddedAt: -1 });

module.exports = mongoose.model('Alumni', alumniSchema);
