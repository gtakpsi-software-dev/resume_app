const mongoose = require('mongoose');
const { bigRef, termYear } = require('./bigRef');

const DISPLAY_MODES = ['named', 'anonymous'];

const lineageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    pledgeClass: { type: termYear, default: undefined },
    family: { type: String, trim: true },
    displayMode: { type: String, enum: DISPLAY_MODES, default: 'named' },
    approved: { type: Boolean, default: false },
    big: { type: bigRef(), default: undefined },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lineage', lineageSchema);
module.exports.DISPLAY_MODES = DISPLAY_MODES;
