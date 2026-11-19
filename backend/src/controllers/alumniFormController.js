const { AlumniUpdateLink, AlumniSubmission } = require('../models');
const { cleanAlumInput, PUBLIC_FIELDS, INDUSTRIES, TERMS } = require('../utils/alumniEdit');
const { hashToken, isTokenShaped } = require('../utils/updateLinks');

const MAX_PENDING_PER_LINK = 1000;
const MESSAGE_MAX = 1000;
const INVALID = { error: true, message: "This link has expired or isn't valid. Ask the VP of Alumni Relations for a new one." };

const replacePending = (linkId, email, submission) =>
  AlumniSubmission.findOneAndUpdate(
    { link: linkId, status: 'pending', 'data.email': email },
    submission.message ? { $set: submission } : { $set: { data: submission.data }, $unset: { message: 1 } }
  );

const findLink = (token) =>
  isTokenShaped(token)
    ? AlumniUpdateLink.findOne({ tokenHash: hashToken(token), revokedAt: null, expiresAt: { $gt: new Date() } })
    : null;

const checkLink = async (req, res) => {
  try {
    const link = await findLink(req.body.token);
    if (!link) return res.status(404).json(INVALID);
    res.status(200).json({ error: false, data: { industries: INDUSTRIES, terms: TERMS } });
  } catch (error) {
    console.error('Check update link error:', error);
    res.status(500).json({ error: true, message: 'Something went wrong. Try again.' });
  }
};

const submitUpdate = async (req, res) => {
  try {
    const link = await findLink(req.body.token);
    if (!link) return res.status(404).json(INVALID);
    if (req.body.hp_7c2) return res.status(201).json({ error: false });

    const { values, problems } = cleanAlumInput(req.body);
    if (!values.email && !problems.some((p) => p.startsWith('Email'))) {
      problems.push('Email is required so the chapter can match you to your record.');
    }
    if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });

    const message = typeof req.body.message === 'string' ? req.body.message.trim().slice(0, MESSAGE_MAX) : '';
    const submission = {
      data: Object.fromEntries(PUBLIC_FIELDS.map((key) => [key, values[key]])),
      message: message || undefined,
    };
    if (await replacePending(link._id, values.email, submission)) return res.status(201).json({ error: false });

    const pending = await AlumniSubmission.countDocuments({ link: link._id, status: 'pending' });
    if (pending >= MAX_PENDING_PER_LINK) {
      return res.status(429).json({ error: true, message: 'This link is not taking more responses right now.' });
    }

    try {
      await AlumniSubmission.create({ link: link._id, ...submission });
    } catch (error) {
      if (error.code !== 11000) throw error;
      await replacePending(link._id, values.email, submission);
      return res.status(201).json({ error: false });
    }
    await AlumniUpdateLink.updateOne({ _id: link._id }, { $inc: { submissions: 1 } });
    res.status(201).json({ error: false });
  } catch (error) {
    console.error('Submit alumni update error:', error);
    res.status(500).json({ error: true, message: 'Something went wrong. Try again.' });
  }
};

module.exports = { checkLink, submitUpdate };
