const mongoose = require('mongoose');

const AUDIENCES = ['off', 'admins', 'everyone'];

const featureSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    audience: { type: String, enum: AUDIENCES, required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

module.exports = mongoose.model('Feature', featureSchema);
module.exports.AUDIENCES = AUDIENCES;
