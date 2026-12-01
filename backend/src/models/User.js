const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const ROLES = ['pledge', 'brother', 'admin'];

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
  isActive: {
    type: Boolean,
    default: true
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  pledgeClass: {
    type: new mongoose.Schema({
      term: { type: String, enum: ['Spring', 'Fall'], required: true },
      year: { type: Number, required: true }
    }, { _id: false }),
    default: undefined
  },
  graduation: {
    type: new mongoose.Schema({
      term: { type: String, enum: ['Spring', 'Fall'], required: true },
      year: { type: Number, required: true }
    }, { _id: false }),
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
  return obj;
};

userSchema.index({ 'photo.fileId': 1 }, { sparse: true });

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.ROLES = ROLES;
