const mongoose = require('mongoose');
const { Resume, User } = require('../models');
const { deleteFile } = require('../utils/gridfs');
const { ingestPdf, isPdf } = require('../utils/resumeIngest');

const caseInsensitive = { locale: 'en', strength: 2 };
const UNSPECIFIED = 'Unspecified';
const TEXT_MAX = 120;
const EARLIEST_YEAR = 1950;
const YEARS_AHEAD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d\s().-]{7,25}$/;
const DUPLICATE_KEY = 11000;

const RACE = "Your resume changed in another tab. Refresh the page and try again.";

const present = (resume) =>
  resume && {
    id: resume._id,
    name: resume.name,
    major: resume.major,
    graduationYear: resume.graduationYear,
    email: resume.email || '',
    phone: resume.phone || '',
    linkedin: resume.linkedin || '',
    companies: (resume.companies || []).map((c) => c.name).filter(Boolean),
    keywords: (resume.keywords || []).map((k) => k.name).filter(Boolean),
    file: String(resume.fileId),
    updatedAt: resume.updatedAt,
  };

const account = (user) => ({
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  role: user.role,
});

const fullName = (user) => `${user.firstName} ${user.lastName}`;

const loadUser = (req) => User.findById(req.user.id).select('firstName lastName email role');

const withTags = (query) => query.populate('companies', 'name').populate('keywords', 'name');

const findOwnResume = async (user) => {
  const own = await Resume.findOne({ owner: user._id, isActive: true });
  if (own) return own;
  try {
    return await Resume.findOneAndUpdate(
      { owner: null, ownerSetByAdmin: { $ne: true }, isActive: true, email: user.email },
      { $set: { owner: user._id } },
      { new: true, collation: caseInsensitive, sort: { updatedAt: -1 } }
    );
  } catch (error) {
    if (error.code !== DUPLICATE_KEY) throw error;
    return Resume.findOne({ owner: user._id, isActive: true });
  }
};

const linkedinUrl = (value) => {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    const host = url.hostname.toLowerCase();
    const isLinkedin = host === 'linkedin.com' || host.endsWith('.linkedin.com');
    return isLinkedin && url.pathname.startsWith('/in/') ? `https://www.linkedin.com${url.pathname.replace(/\/+$/, '')}` : null;
  } catch {
    return null;
  }
};

const CHECKS = {
  major: (v) => ({ value: v || UNSPECIFIED }),
  graduationYear: (v) => {
    if (!v) return { value: UNSPECIFIED };
    const year = Number(v);
    const latest = new Date().getFullYear() + YEARS_AHEAD;
    return /^\d{4}$/.test(v) && year >= EARLIEST_YEAR && year <= latest
      ? { value: v }
      : { problem: `Graduation year must be a year between ${EARLIEST_YEAR} and ${latest}.` };
  },
  email: (v) => (!v || EMAIL.test(v) ? { value: v.toLowerCase() } : { problem: "Contact email doesn't look right." }),
  phone: (v) => (!v || PHONE.test(v) ? { value: v } : { problem: "Phone number doesn't look right." }),
  linkedin: (v) => {
    if (!v) return { value: '' };
    const url = linkedinUrl(v);
    return url ? { value: url } : { problem: 'LinkedIn must be a linkedin.com/in/ profile link.' };
  },
};

const cleanProfile = (body, current) => {
  const values = {};
  const problems = [];
  Object.entries(CHECKS).forEach(([key, check]) => {
    if (body[key] === undefined) return;
    if (typeof body[key] !== 'string') return problems.push(`${key} must be text.`);
    const raw = body[key].trim();
    if (raw.length > TEXT_MAX) return problems.push(`${key} must be ${TEXT_MAX} characters or fewer.`);
    if (raw === (current[key] || '')) return;
    const { value, problem } = check(raw);
    if (problem) problems.push(problem);
    else values[key] = value;
  });
  return { values, problems };
};

const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error(`${label} error:`, error);
    res.status(500).json({ error: true, message: `Error ${label.toLowerCase()}.` });
  }
};

const getProfile = handle('Loading profile', async (req, res) => {
  const user = await loadUser(req);
  const resume = await findOwnResume(user);
  const full = resume && (await withTags(Resume.findById(resume._id)));
  res.status(200).json({ error: false, data: { user: account(user), resume: present(full) } });
});

const updateProfile = handle('Saving profile', async (req, res) => {
  const user = await loadUser(req);
  const resume = await findOwnResume(user);
  if (!resume) return res.status(404).json({ error: true, message: 'Upload your resume first.' });

  const { values, problems } = cleanProfile(req.body, resume);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });

  const saved = await withTags(
    Resume.findOneAndUpdate(
      { _id: resume._id, owner: user._id, isActive: true },
      { $set: { ...values, name: fullName(user) } },
      { new: true }
    )
  );
  if (!saved) return res.status(409).json({ error: true, message: RACE });
  res.status(200).json({ error: false, data: { user: account(user), resume: present(saved) } });
});

const blank = (value) => !value || value === UNSPECIFIED;

const uploadOwnResume = handle('Uploading resume', async (req, res) => {
  if (!req.file) return res.status(400).json({ error: true, message: 'Choose a PDF to upload.' });
  if (!isPdf(req.file.buffer)) return res.status(400).json({ error: true, message: "That file isn't a PDF." });

  const user = await loadUser(req);
  const existing = await findOwnResume(user);
  const { fileId, parsed, companies, keywords, rawText, embedding } = await ingestPdf(req.file);
  const discardUpload = () =>
    deleteFile(fileId).catch((error) => console.error('Could not remove unused resume file:', error));
  const content = { fileId, companies, keywords, rawText, embedding, name: fullName(user), uploadedBy: String(user._id) };

  let saved;
  try {
    if (existing) {
      const fill = Object.fromEntries(
        ['major', 'graduationYear', 'email', 'phone', 'linkedin']
          .filter((key) => blank(existing[key]) && !blank(parsed[key]))
          .map((key) => [key, parsed[key]])
      );
      saved = await Resume.findOneAndUpdate(
        { _id: existing._id, owner: user._id, isActive: true, fileId: existing.fileId },
        { $set: { ...content, ...fill } },
        { new: true }
      );
      if (!saved) {
        await discardUpload();
        return res.status(409).json({ error: true, message: RACE });
      }
      await deleteFile(existing.fileId).catch((error) => console.error('Could not remove replaced resume file:', error));
    } else {
      [saved] = await Resume.create([
        {
          ...content,
          owner: user._id,
          major: parsed.major || UNSPECIFIED,
          graduationYear: parsed.graduationYear || UNSPECIFIED,
          email: parsed.email || '',
          phone: parsed.phone || '',
          linkedin: parsed.linkedin || '',
        },
      ]);
    }
  } catch (error) {
    await discardUpload();
    if (error.code === DUPLICATE_KEY) return res.status(409).json({ error: true, message: RACE });
    throw error;
  }
  const full = await withTags(Resume.findById(saved._id));
  res.status(existing ? 200 : 201).json({ error: false, data: { user: account(user), resume: present(full) } });
});

const deleteOwnResume = handle('Removing resume', async (req, res) => {
  const resume = await Resume.findOneAndDelete({ owner: req.user.id, isActive: true });
  if (!resume) return res.status(404).json({ error: true, message: "You don't have a resume on file." });
  await deleteFile(resume.fileId).catch((error) => console.error('Could not remove deleted resume file:', error));
  res.status(200).json({ error: false });
});

const setResumeOwner = handle('Linking resume', async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(404).json({ error: true, message: 'Resume not found.' });

  if (userId === null || userId === '') {
    const result = await Resume.updateOne({ _id: id, isActive: true }, { $unset: { owner: 1 }, $set: { ownerSetByAdmin: true } });
    if (!result.matchedCount) return res.status(404).json({ error: true, message: 'Resume not found.' });
    return res.status(200).json({ error: false, data: { owner: null } });
  }

  if (!mongoose.isObjectIdOrHexString(userId)) return res.status(400).json({ error: true, message: 'Choose a member.' });
  const owner = await User.findOne({ _id: userId, isActive: true }).select('firstName lastName email');
  if (!owner) return res.status(404).json({ error: true, message: 'That member was not found.' });

  try {
    const result = await Resume.updateOne({ _id: id, isActive: true }, { $set: { owner: owner._id, ownerSetByAdmin: true } });
    if (!result.matchedCount) return res.status(404).json({ error: true, message: 'Resume not found.' });
  } catch (error) {
    if (error.code !== DUPLICATE_KEY) throw error;
    return res.status(409).json({ error: true, message: `${owner.firstName} ${owner.lastName} already has a resume linked.` });
  }
  res.status(200).json({
    error: false,
    data: { owner: { id: owner._id, name: `${owner.firstName} ${owner.lastName}`, email: owner.email } },
  });
});

module.exports = { getProfile, updateProfile, uploadOwnResume, deleteOwnResume, setResumeOwner };
