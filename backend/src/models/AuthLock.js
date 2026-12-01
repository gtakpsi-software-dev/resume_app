const mongoose = require('mongoose');

const authLockSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  failures: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});

authLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('AuthLock', authLockSchema);
