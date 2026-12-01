const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const { STATUSES, TIERS } = require('../utils/directoryValues');
const { bigRef } = require('./bigRef');

const ROLES = ['pledge', 'brother', 'admin'];

const term = () =>
  new mongoose.Schema({
    term: { type: String, enum: ['Spring', 'Fall'], required: true },
    year: { type: Number, required: true }
  }, { _id: false });

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    validate: {
      validator: (v) => /^\S+@\S+\.\S+$/.test(v),
      message: 'Please enter a valid email'
    }
  },
  password: String,
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  altName: {
    type: String,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  role: {
    type: String,
    enum: ROLES,
    default: 'pledge'
  },
  alumniEditor: {
    type: Boolean,
    default: false
  },
  pledgeEd: {
    type: Boolean,
    default: false
  },
  owner: {
    type: Boolean,
    default: false
  },
  big: {
    type: bigRef(),
    default: undefined
  },
  isActive: {
    type: Boolean,
    default: true
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  pledgeClass: {
    type: term(),
    default: undefined
  },
  graduation: {
    type: term(),
    default: undefined
  },
  standing: {
    type: String,
    enum: ['Freshman', 'Sophomore', 'Junior', 'Senior'],
    default: undefined
  },
  photo: {
    fileId: mongoose.Schema.Types.ObjectId,
    contentType: String,
    updatedAt: Date
  },
  directory: {
    status: { type: String, enum: STATUSES },
    tier: { type: String, enum: TIERS },
    directorships: { type: [String], default: undefined },
    major: String,
    house: String,
    family: String,
    phone: String,
    linkedin: String,
    hometown: String,
    gtEmail: String,
    gtUsername: String,
    gtidHash: { type: String, select: false },
    dietary: String,
    gender: String,
    birthday: Date,
    venmo: String,
    zelle: String,
    importedAt: Date
  },
  directoryLocks: {
    type: [String],
    default: undefined
  },
  oneOnOneOptIn: {
    type: term(),
    default: undefined
  }
}, {
  timestamps: true
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password') || !this.password) return next();

  try {
    this.password = await bcrypt.hash(this.password, 12);
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.methods.validPassword = async function(password) {
  return Boolean(this.password) && bcrypt.compare(password, this.password);
};

userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  if (obj.directory) delete obj.directory.gtidHash;
  return obj;
};

userSchema.index({ 'photo.fileId': 1 }, { sparse: true });

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.ROLES = ROLES;
