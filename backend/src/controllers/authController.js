const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { User, EmailCode, AuthLock } = require('../models');
const { generateToken } = require('../utils/jwt');
const { EMAIL } = require('../utils/roster');
const { canSend, sendCode } = require('../utils/mailer');
const { photoUrl } = require('../utils/photoUrl');

const BCRYPT_COST = 12;
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', BCRYPT_COST);
const MAX_PASSWORD_BYTES = 72;
const CODE_DIGITS = 8;
const CODE_PATTERN = new RegExp(`^\\d{${CODE_DIGITS}}$`);
const CODE_MINUTES = 15;
const RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const DUPLICATE_KEY = 11000;
const CODE_KEY = crypto.createHmac('sha256', process.env.JWT_SECRET).update('email-codes').digest();
const LOCKS = {
  code: { limit: 10, ms: 24 * 60 * 60 * 1000 },
  login: { limit: 10, ms: 15 * 60 * 1000 },
};

const SENT = 'If that email is on the roster, we sent it a code. It can take a minute to arrive.';
const SENT_RESET = 'If that email has an account, we sent it a code. It can take a minute to arrive.';
const BAD_CODE = 'That code is wrong or has expired. Request a new one.';
const NO_EMAIL = "Email isn't set up on the server yet. Ask a chapter officer.";
const CODE_LOCKED = 'Too many wrong codes for this email. Try again tomorrow.';
const LOGIN_LOCKED = 'Too many attempts. Try again in 15 minutes.';

const ELIGIBLE = {
  signup: (email) => ({ email, isActive: true, role: { $ne: 'admin' }, password: { $exists: false } }),
  reset: (email) => ({ email, isActive: true, password: { $exists: true } }),
};

const field = (body, key) => (typeof body[key] === 'string' ? body[key].trim() : '');

const account = (user) => ({
  id: user._id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  canEditAlumni: user.role === 'admin' || Boolean(user.alumniEditor),
  pledgeEd: Boolean(user.pledgeEd),
  canPledgeEd: user.role === 'admin' || Boolean(user.pledgeEd),
  isOwner: user.role === 'admin' && Boolean(user.owner),
  photoUrl: photoUrl(user)
});

const session = (user) => ({
  user: account(user),
  token: generateToken({ id: user._id.toString(), email: user.email, role: user.role, tokenVersion: user.tokenVersion })
});

const hashCode = (email, purpose, code) =>
  crypto.createHmac('sha256', CODE_KEY).update(`${purpose}:${email}:${code}`).digest('hex');

const isLocked = (kind, key) =>
  AuthLock.exists({ key, failures: { $gte: LOCKS[kind].limit }, expiresAt: { $gt: new Date() } });

const recordFailure = (kind, key) => {
  const { limit, ms } = LOCKS[kind];
  const now = new Date();
  const end = new Date(now.getTime() + ms);
  const active = { $gt: ['$expiresAt', now] };
  return AuthLock.updateOne(
    { key },
    [
      {
        $set: {
          failures: { $cond: [active, { $add: ['$failures', 1] }, 1] },
          expiresAt: { $cond: [active, '$expiresAt', end] },
        },
      },
      { $set: { expiresAt: { $cond: [{ $eq: ['$failures', limit] }, end, '$expiresAt'] } } },
    ],
    { upsert: true }
  );
};

const clearFailures = (key) => AuthLock.deleteOne({ key });

const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const passwordProblem = (password) => {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) return 'Password must be 72 characters or fewer.';
  return null;
};

const issueCode = async (email, purpose) => {
  const now = Date.now();
  const code = String(crypto.randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, '0');
  try {
    await EmailCode.findOneAndUpdate(
      { email, purpose, lastSentAt: { $lte: new Date(now - RESEND_SECONDS * 1000) } },
      {
        $set: {
          codeHash: hashCode(email, purpose, code),
          expiresAt: new Date(now + CODE_MINUTES * 60 * 1000),
          attempts: 0,
          lastSentAt: new Date(now),
        },
      },
      { upsert: true }
    );
  } catch (error) {
    if (error.code === DUPLICATE_KEY) return;
    throw error;
  }
  sendCode(email, purpose, code, CODE_MINUTES).catch((error) => console.error(`Send ${purpose} email error:`, error.message));
};

const checkCode = async (email, purpose, code) => {
  if (!CODE_PATTERN.test(code)) return false;
  const record = await EmailCode.findOneAndUpdate(
    { email, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { new: true }
  );
  if (!record || !sameHash(record.codeHash, hashCode(email, purpose, code))) return false;
  const { deletedCount } = await EmailCode.deleteOne({ _id: record._id, codeHash: record.codeHash });
  return deletedCount === 1;
};

const consumeCode = async (email, purpose, code) => {
  const key = `code:${purpose}:${email}`;
  if (await isLocked('code', key)) return CODE_LOCKED;
  if (!(await checkCode(email, purpose, code))) {
    await recordFailure('code', key);
    return BAD_CODE;
  }
  await clearFailures(key);
  return null;
};

const startCode = (purpose, message) => async (req, res) => {
  try {
    const email = field(req.body, 'email').toLowerCase();
    if (!EMAIL.test(email)) return res.status(400).json({ error: true, message: 'Enter a valid email.' });
    if (!canSend()) return res.status(503).json({ error: true, message: NO_EMAIL });

    if (await User.exists(ELIGIBLE[purpose](email))) await issueCode(email, purpose);
    res.status(200).json({ error: false, message, data: { resendAfter: RESEND_SECONDS } });
  } catch (error) {
    console.error(`Send ${purpose} code error:`, error);
    res.status(500).json({ error: true, message: 'Something went wrong. Try again in a minute.' });
  }
};

const readFinish = (body) => ({
  email: field(body, 'email').toLowerCase(),
  code: field(body, 'code'),
  password: typeof body.password === 'string' ? body.password : '',
});

const finishSignup = async (req, res) => {
  try {
    const { email, code, password } = readFinish(req.body);
    if (!email || !code || !password) {
      return res.status(400).json({ error: true, message: 'Enter your email, the code, and a password.' });
    }
    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ error: true, message: problem });
    const codeProblem = await consumeCode(email, 'signup', code);
    if (codeProblem) return res.status(400).json({ error: true, message: codeProblem });

    const user = await User.findOneAndUpdate(
      ELIGIBLE.signup(email),
      { $set: { password: await bcrypt.hash(password, BCRYPT_COST) } },
      { new: true }
    );
    if (!user) return res.status(409).json({ error: true, message: 'You already have an account. Sign in instead.' });

    res.status(201).json({ error: false, message: 'Registration successful.', data: session(user) });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: true, message: 'Error during registration.' });
  }
};

const finishReset = async (req, res) => {
  try {
    const { email, code, password } = readFinish(req.body);
    if (!email || !code || !password) {
      return res.status(400).json({ error: true, message: 'Enter your email, the code, and a new password.' });
    }
    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ error: true, message: problem });
    const codeProblem = await consumeCode(email, 'reset', code);
    if (codeProblem) return res.status(400).json({ error: true, message: codeProblem });

    const user = await User.findOneAndUpdate(
      ELIGIBLE.reset(email),
      { $set: { password: await bcrypt.hash(password, BCRYPT_COST) }, $inc: { tokenVersion: 1 } },
      { new: true }
    );
    if (!user) return res.status(400).json({ error: true, message: BAD_CODE });

    res.status(200).json({ error: false, message: 'Password updated.', data: session(user) });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ error: true, message: 'Error resetting password.' });
  }
};

const login = async (req, res) => {
  try {
    const email = field(req.body, 'email').toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: true, message: 'Please provide email and password.' });
    }

    const key = `login:${email}`;
    if (await isLocked('login', key)) return res.status(429).json({ error: true, message: LOGIN_LOCKED });

    const user = await User.findOne({ email });
    const isValidPassword = user?.password ? await user.validPassword(password) : await bcrypt.compare(password, DUMMY_HASH);
    if (!user || !isValidPassword) {
      await recordFailure('login', key);
      return res.status(401).json({ error: true, message: 'Invalid email or password.' });
    }
    await clearFailures(key);

    if (!user.isActive) {
      return res.status(403).json({ error: true, message: 'Your access has been removed. Ask an officer if this is a mistake.' });
    }

    res.status(200).json({ error: false, message: 'Login successful.', data: session(user) });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: true, message: 'Error during login.' });
  }
};

const logout = async (req, res) => {
  try {
    await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
    res.status(200).json({ error: false, message: 'Signed out.' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: true, message: 'Error signing out.' });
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
  startSignup: startCode('signup', SENT),
  finishSignup,
  startReset: startCode('reset', SENT_RESET),
  finishReset,
  login,
  logout,
  getCurrentUser
};
