const bcrypt = require('bcrypt');
const { User } = require('../models');
const { generateToken } = require('../utils/jwt');

const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 10);
const MAX_PASSWORD_BYTES = 72;

const field = (body, key) => (typeof body[key] === 'string' ? body[key].trim() : '');

const account = (user) => ({
  id: user._id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  canEditAlumni: user.role === 'admin' || Boolean(user.alumniEditor)
});

const session = (user) => ({
  user: account(user),
  token: generateToken({ id: user._id.toString(), email: user.email, role: user.role })
});

const register = async (req, res) => {
  try {
    const email = field(req.body, 'email').toLowerCase();
    const accessCode = field(req.body, 'accessCode');
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: true, message: 'Please provide your email and a password.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: true, message: 'Password must be at least 8 characters.' });
    }
    if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
      return res.status(400).json({ error: true, message: 'Password must be 72 characters or fewer.' });
    }
    if (!process.env.MEMBER_ACCESS_CODE || accessCode !== process.env.MEMBER_ACCESS_CODE) {
      return res.status(403).json({ error: true, message: 'Invalid access code.' });
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await User.findOneAndUpdate(
      { email, isActive: true, role: { $ne: 'admin' }, password: { $exists: false } },
      { $set: { password: hash } },
      { new: true }
    );

    if (!user) {
      const existing = await User.exists({ email, isActive: true });
      return existing
        ? res.status(409).json({ error: true, message: 'You already have an account. Sign in instead.' })
        : res.status(403).json({ error: true, message: "This email isn't on the chapter roster. Ask an officer to add you." });
    }

    res.status(201).json({ error: false, message: 'Registration successful.', data: session(user) });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: true, message: 'Error during registration.' });
  }
};

const login = async (req, res) => {
  try {
    const email = field(req.body, 'email').toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: true, message: 'Please provide email and password.' });
    }

    const user = await User.findOne({ email });
    const isValidPassword = user?.password ? await user.validPassword(password) : await bcrypt.compare(password, DUMMY_HASH);
    if (!user || !isValidPassword) {
      return res.status(401).json({ error: true, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: true, message: 'Your access has been removed. Ask an officer if this is a mistake.' });
    }

    res.status(200).json({ error: false, message: 'Login successful.', data: session(user) });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: true, message: 'Error during login.' });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: true, message: 'User not found.' });
    }
    res.status(200).json({ error: false, data: account(user) });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: true, message: 'Error retrieving user profile.' });
  }
};

module.exports = {
  register,
  login,
  getCurrentUser
};
