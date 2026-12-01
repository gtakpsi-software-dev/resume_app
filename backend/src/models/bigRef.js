const mongoose = require('mongoose');

const BIG_KINDS = ['user', 'alumni', 'lineage'];
const BIG_STATUSES = ['pending', 'confirmed'];

const termYear = new mongoose.Schema(
  {
    term: { type: String, enum: ['Spring', 'Summer', 'Fall', 'Winter'] },
    year: Number,
  },
  { _id: false }
);

const bigRef = () =>
  new mongoose.Schema(
    {
      kind: { type: String, enum: BIG_KINDS, required: true },
      id: { type: mongoose.Schema.Types.ObjectId, required: true },
      name: String,
      pledgeClass: { type: termYear, default: undefined },
      status: { type: String, enum: BIG_STATUSES, default: 'pending' },
      setBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      setAt: Date,
    },
    { _id: false }
  );

module.exports = { BIG_KINDS, BIG_STATUSES, bigRef, termYear };
