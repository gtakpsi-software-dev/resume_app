const mongoose = require('mongoose');
const { Resume, User } = require('../models');
const { deleteFile } = require('../utils/gridfs');
const { ingestPdf, isPdf } = require('../utils/resumeIngest');
const { photoUrl } = require('../utils/photoUrl');
const { cleanGraduation, presentGraduation } = require('../utils/graduation');
const { cleanStanding } = require('../utils/standing');
const { presentMember, isBrotherRole, hasGtid } = require('../utils/memberView');
const { isOpenNow } = require('../utils/memberTerm');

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
    listed: resume.listed !== false,
    file: String(resume.fileId),
    updatedAt: resume.updatedAt,
  };

const account = (user) => ({
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  role: user.role,
  pledgeClass: user.pledgeClass?.term ? { term: user.pledgeClass.term, year: user.pledgeClass.year } : null,
  graduation: presentGraduation(user.graduation),
  standing: user.standing || null,
  photoUrl: photoUrl(user),
  fromDirectory: Boolean(user.directory?.importedAt),
  openToOneOnOnes: isBrotherRole(user.role) ? isOpenNow(user) : null,
  directory: presentMember(user, { id: user._id, role: user.role }, { gtidOnFile: user.$locals?.gtidOnFile }).directory,
});

const fullName = (user) => `${user.firstName} ${user.lastName}`;

const USER_FIELDS = 'firstName lastName email role isActive photo pledgeClass graduation standing oneOnOneOptIn directory.status directory.tier directory.directorships directory.major directory.house directory.family directory.phone directory.linkedin directory.hometown directory.gtEmail directory.gtUsername directory.dietary directory.gender directory.birthday directory.venmo directory.zelle directory.importedAt';

const loadUser = async (req) => {
  const user = await User.findById(req.user.id).select(USER_FIELDS);
  if (user) user.$locals.gtidOnFile = await hasGtid(user._id);
  return user;
};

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

const RESUME_KEYS = [...Object.keys(CHECKS), 'listed'];
const touchesResume = (body) => RESUME_KEYS.some((key) => body[key] !== undefined);

const cleanListed = (body, user) => {
  if (body.listed === undefined) return {};
  if (typeof body.listed !== 'boolean') return { problem: 'Choose whether to show your resume.' };
  if (user.role === 'pledge' && !body.listed) return { problem: 'Pledge resumes always show on the Pledges page.' };
  return { value: body.listed };
};

const saveResumeDetails = (resume, user, values) =>
  withTags(
    Resume.findOneAndUpdate(
      { _id: resume._id, owner: user._id, isActive: true },
      { $set: { ...values, name: fullName(user) } },
      { new: true }
    )
  );

const saveAccount = (userId, fields) => {
  const set = Object.fromEntries(Object.entries(fields).filter(([, value]) => value));
  const unset = Object.fromEntries(Object.entries(fields).filter(([, value]) => !value).map(([key]) => [key, 1]));
  return User.updateOne({ _id: userId }, { ...(Object.keys(set).length && { $set: set }), ...(Object.keys(unset).length && { $unset: unset }) });
};

const updateProfile = handle('Saving profile', async (req, res) => {
  const user = await loadUser(req);
  const wantsResume = touchesResume(req.body);
  const resume = await findOwnResume(user);
  if (wantsResume && !resume) return res.status(404).json({ error: true, message: 'Upload your resume first.' });

  const listed = cleanListed(req.body, user);
  const details = wantsResume ? cleanProfile(req.body, resume) : { values: {}, problems: [] };
  const lockedPc = req.body.pledgeClass !== undefined && 'Your pledge class is set by an admin.';
  const fromSheet = user.directory?.importedAt && req.body.standing !== undefined
    && 'Your class year comes from the chapter directory and moves up each spring. Report a correction if it is wrong.';
  const grad = req.body.graduation === undefined ? {} : cleanGraduation(req.body.graduation);
  const standing = req.body.standing === undefined ? {} : cleanStanding(req.body.standing);
  const problems = [lockedPc, fromSheet, grad.problem, standing.problem, listed.problem, ...details.problems].filter(Boolean);
  if (problems.length) return res.status(400).json({ error: true, message: problems.join(' ') });

  const gradYear = grad.value ? { graduationYear: String(grad.value.year) } : {};
  const resumeValues = { ...details.values, ...(resume && gradYear), ...('value' in listed && { listed: listed.value }) };
  let saved = resume && (await withTags(Resume.findById(resume._id)));
  if (Object.keys(resumeValues).length) {
    saved = await saveResumeDetails(resume, user, resumeValues);
    if (!saved) return res.status(409).json({ error: true, message: RACE });
  }
  const accountFields = {
    ...('value' in grad && { graduation: grad.value }),
    ...('value' in standing && { standing: standing.value }),
  };
  if (Object.keys(accountFields).length) await saveAccount(user._id, accountFields);
  if ('value' in grad && user.directory?.importedAt) {
    await User.updateOne({ _id: user._id }, { $addToSet: { directoryLocks: 'graduation' } });
  }
  res.status(200).json({ error: false, data: { user: account(await loadUser(req)), resume: present(saved) } });
});

const blank = (value) => !value || value === UNSPECIFIED;

const storeResume = async (user, file, actor) => {
  const existing = await findOwnResume(user);
  const { fileId, parsed, companies, keywords, rawText, embedding } = await ingestPdf(file);
  const discardUpload = () =>
    deleteFile(fileId).catch((error) => console.error('Could not remove unused resume file:', error));
  const content = {
    fileId,
    companies,
    keywords,
    rawText,
    embedding,
    name: fullName(user),
    uploadedBy: String(actor?.id ?? user._id),
    ...(actor && { ownerSetByAdmin: true }),
  };

  const undergradYear = user.graduation?.year ? String(user.graduation.year) : null;
  let saved;
  try {
    if (existing) {
      const fill = Object.fromEntries(
        ['major', 'graduationYear', 'email', 'phone', 'linkedin']
          .filter((key) => blank(existing[key]) && !blank(parsed[key]))
          .map((key) => [key, parsed[key]])
      );
      if (undergradYear) fill.graduationYear = undergradYear;
      saved = await Resume.findOneAndUpdate(
        { _id: existing._id, owner: user._id, isActive: true, fileId: existing.fileId },
        { $set: { ...content, ...fill } },
        { new: true }
      );
      if (!saved) {
        await discardUpload();
        return null;
      }
      await deleteFile(existing.fileId).catch((error) => console.error('Could not remove replaced resume file:', error));
    } else {
      [saved] = await Resume.create([
        {
          ...content,
          owner: user._id,
          major: parsed.major || UNSPECIFIED,
          graduationYear: undergradYear || parsed.graduationYear || UNSPECIFIED,
          email: parsed.email || '',
          phone: parsed.phone || '',
          linkedin: parsed.linkedin || '',
        },
      ]);
    }
  } catch (error) {
    await discardUpload();
    if (error.code === DUPLICATE_KEY) return null;
    throw error;
  }
  return { resume: await withTags(Resume.findById(saved._id)), created: !existing };
};

const removeResume = async (ownerId) => {
  const resume = await Resume.findOneAndDelete({ owner: ownerId, isActive: true });
  if (resume) await deleteFile(resume.fileId).catch((error) => console.error('Could not remove deleted resume file:', error));
  return Boolean(resume);
};

const fileProblem = (file) => {
  if (!file) return 'Choose a PDF to upload.';
  if (!isPdf(file.buffer)) return "That file isn't a PDF.";
  return null;
};

const uploadOwnResume = handle('Uploading resume', async (req, res) => {
  const problem = fileProblem(req.file);
  if (problem) return res.status(400).json({ error: true, message: problem });

  const user = await loadUser(req);
  const stored = await storeResume(user, req.file);
  if (!stored) return res.status(409).json({ error: true, message: RACE });
  res.status(stored.created ? 201 : 200).json({ error: false, data: { user: account(user), resume: present(stored.resume) } });
});

const deleteOwnResume = handle('Removing resume', async (req, res) => {
  if (!(await removeResume(req.user.id))) {
    return res.status(404).json({ error: true, message: "You don't have a resume on file." });
  }
  res.status(200).json({ error: false });
});

const findMember = (id) => (mongoose.isObjectIdOrHexString(id) ? User.findOne({ _id: id, isActive: true }).select(USER_FIELDS) : null);

const uploadMemberResume = handle('Uploading resume', async (req, res) => {
  const problem = fileProblem(req.file);
  if (problem) return res.status(400).json({ error: true, message: problem });

  const user = await findMember(req.params.id);
  if (!user) return res.status(404).json({ error: true, message: 'That member was not found.' });
  const stored = await storeResume(user, req.file, req.user);
  if (!stored) {
    return res.status(409).json({ error: true, message: 'Their resume changed while this was uploading. Refresh and try again.' });
  }
  res.status(stored.created ? 201 : 200).json({ error: false, data: { resume: present(stored.resume) } });
});

const deleteMemberResume = handle('Removing resume', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id) || !(await removeResume(req.params.id))) {
    return res.status(404).json({ error: true, message: "They don't have a resume on file." });
  }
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

module.exports = {
  getProfile,
  updateProfile,
  uploadOwnResume,
  deleteOwnResume,
  uploadMemberResume,
  deleteMemberResume,
  setResumeOwner,
};
