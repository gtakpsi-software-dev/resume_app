const mongoose = require('mongoose');
const { User, Resume, Alumni, AlumniChange, EmailCode, Experience, Setting, Star, Correction } = require('../models');
const { actor, handle, httpError, inTransaction, saveNewAlum, saveAlumChanges } = require('./alumniEditController');
const { cleanFields } = require('../utils/alumniEdit');
const { importKey } = require('../utils/alumniNormalize');
const { refreshAlumEmbedding } = require('../utils/alumniEmbedding');
const { deleteFile } = require('../utils/gridfs');
const { discardPhoto } = require('../utils/photoStore');
const { parseYear } = require('../utils/resumeSearch');
const { currentPledgeClass, pledgeClassLabel, pledgeClassOrder, samePledgeClass } = require('../utils/pledgeClass');
const { graduatesBy, graduationLabel, graduationOrder, presentGraduation } = require('../utils/graduation');
const { createRoundFor, presentRound } = require('./alumniRoundController');
const { canSend, sendUpdateLink } = require('../utils/mailer');
const { siteOrigin } = require('../utils/origins');
const { isSpring, BUMPS } = require('../utils/standing');
const { archiveFeedbackFor } = require('../utils/feedbackArchive');
const { NO_OWNER, OWNERS_ONLY, isActiveOwner, ownersRemainWithout } = require('../utils/owners');
const { handOffBigs } = require('../utils/bigs');
const { isEnabled } = require('../utils/features');
const { clearTreeCache } = require('../utils/lineageTree');

const MAX_BATCH = 500;
const ROUND_DAYS = 30;
const LABEL_MAX = 80;
const UNSPECIFIED = 'Unspecified';
const caseInsensitive = { locale: 'en', strength: 2 };
const STANDING_KEY = 'standingAdvancedFor';
const DUPLICATE_KEY = 11000;
const ADVANCING = BUMPS.map(([from]) => from);

const fullName = (user) => `${user.firstName} ${user.lastName}`;
const pcOf = (user) => (user.pledgeClass?.term ? { term: user.pledgeClass.term, year: user.pledgeClass.year } : null);
const known = (value) => (value && value !== UNSPECIFIED ? value : null);

const cleanIds = (raw) => {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_BATCH) return null;
  const ids = raw.map(String);
  if (!ids.every((id) => mongoose.isObjectIdOrHexString(id))) return null;
  return [...new Set(ids)];
};

const pledgeTarget = (pledges, now) => {
  const current = currentPledgeClass(now);
  if (pledges.some((p) => samePledgeClass(p.pledgeClass, current))) return current;
  const counts = new Map();
  pledges.filter((p) => p.pledgeClass?.term).forEach((p) => {
    const key = pledgeClassLabel(p.pledgeClass);
    counts.set(key, { pc: p.pledgeClass, count: (counts.get(key)?.count || 0) + 1 });
  });
  const ranked = [...counts.values()].sort((a, b) => b.count - a.count || pledgeClassOrder(b.pc) - pledgeClassOrder(a.pc));
  return ranked[0]?.pc || null;
};

const crossoverPreview = handle('Loading pledges', async (req, res) => {
  const pledges = await User.find({ role: 'pledge', isActive: true }).sort({ lastName: 1, firstName: 1 }).lean();
  const target = pledgeTarget(pledges);
  res.status(200).json({
    error: false,
    data: {
      pledgeClass: pledgeClassLabel(target),
      people: pledges.map((p) => ({
        id: p._id,
        name: fullName(p),
        email: p.email,
        pledgeClass: pledgeClassLabel(p.pledgeClass),
        selected: Boolean(target) && samePledgeClass(p.pledgeClass, target),
      })),
    },
  });
});

const crossOver = handle('Crossing over pledges', async (req, res) => {
  const ids = cleanIds(req.body.ids);
  if (!ids) return res.status(400).json({ error: true, message: 'Choose who is crossing over.' });
  const { crossed, archived } = await inTransaction(async (session) => {
    const pledges = await User.find({ _id: { $in: ids }, role: 'pledge', isActive: true }).select('_id').session(session).lean();
    const pledgeIds = pledges.map((p) => p._id);
    if (!pledgeIds.length) return { crossed: 0, archived: { oneOnOnes: 0, summaries: 0 } };
    const result = await User.updateMany({ _id: { $in: pledgeIds }, role: 'pledge' }, { $set: { role: 'brother' } }, { session });
    return { crossed: result.modifiedCount, archived: await archiveFeedbackFor(pledgeIds, session) };
  });
  res.status(200).json({ error: false, data: { crossed, skipped: ids.length - crossed, archived } });
});

const contactEmails = (user, resume) =>
  [...new Set([resume?.email, user.email].map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))];

const matchAlum = async (user, resume) => {
  const emails = contactEmails(user, resume);
  const byEmail = emails.length
    ? await Alumni.find({ email: { $in: emails } }).collation(caseInsensitive).sort({ archivedAt: 1, updatedAt: -1 })
    : [];
  if (byEmail.length) return byEmail.find((a) => !a.archivedAt) || byEmail[0];
  const keys = [
    ...emails.map((email) => importKey({ email })),
    importKey({ firstName: user.firstName, lastName: user.lastName, pledgeClass: pcOf(user) }),
  ];
  return Alumni.findOne({ importKey: { $in: keys } });
};

const graduationOf = (user, resume) => {
  const exact = presentGraduation(user.graduation);
  if (exact) return { graduation: exact, yearOnly: false };
  const year = parseYear(resume?.graduationYear);
  return year ? { graduation: { year }, yearOnly: true } : { graduation: null, yearOnly: false };
};

const RAW_FIELDS = (user, resume) => {
  const { graduation } = graduationOf(user, resume);
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    email: contactEmails(user, resume)[0] || null,
    phone: user.directory?.phone || resume?.phone || null,
    linkedin: user.directory?.linkedin || resume?.linkedin || null,
    major: user.directory?.major || known(resume?.major),
    graduation,
    pledgeClass: pcOf(user),
  };
};

const alumValues = (user, resume) =>
  Object.fromEntries(
    Object.entries(RAW_FIELDS(user, resume)).flatMap(([key, raw]) => {
      if (!raw) return [];
      const { values, problems } = cleanFields({ [key]: raw }, [key]);
      return problems.length || !values[key] ? [] : [[key, values[key]]];
    })
  );

const isBlank = (value) => value === null || value === undefined || value === '' || (typeof value === 'object' && !value.year);

const standingStatus = async (now = new Date()) => {
  const spring = isSpring(now);
  const [stamp, advancing] = await Promise.all([
    Setting.findOne({ key: STANDING_KEY }).lean(),
    User.countDocuments({ isActive: true, standing: { $in: ADVANCING } }),
  ]);
  return { spring, year: now.getFullYear(), alreadyAdvanced: stamp?.value === now.getFullYear(), advancing };
};

const advanceStandings = async (now = new Date()) => {
  if (!isSpring(now)) return { advanced: 0, reason: 'fall' };
  const year = now.getFullYear();
  await Setting.init();
  try {
    const advanced = await inTransaction(async (session) => {
      await Setting.findOneAndUpdate({ key: STANDING_KEY, value: { $ne: year } }, { $set: { value: year } }, { upsert: true, session });
      const result = await User.bulkWrite(
        BUMPS.map(([from, to]) => ({ updateMany: { filter: { isActive: true, standing: from }, update: { $set: { standing: to } } } })),
        { ordered: true, session }
      );
      return result.modifiedCount;
    });
    return { advanced, reason: null };
  } catch (error) {
    if (error.code === DUPLICATE_KEY) return { advanced: 0, reason: 'already' };
    throw error;
  }
};

const graduatePreview = handle('Loading brothers', async (req, res) => {
  const now = new Date();
  const brothers = await User.find({ role: { $in: ['brother', 'admin'] }, isActive: true }).sort({ lastName: 1, firstName: 1 }).lean();
  const resumes = await Resume.find({ owner: { $in: brothers.map((b) => b._id) }, isActive: true }).lean();
  const byOwner = new Map(resumes.map((r) => [String(r.owner), r]));
  const people = await Promise.all(
    brothers.map(async (b) => {
      const resume = byOwner.get(String(b._id));
      const { graduation, yearOnly } = graduationOf(b, resume);
      const values = alumValues(b, resume);
      const match = await matchAlum(b, resume);
      const isSelf = String(b._id) === String(req.user.id);
      return {
        id: b._id,
        name: fullName(b),
        email: b.email,
        role: b.role,
        isSelf,
        pledgeClass: pledgeClassLabel(b.pledgeClass),
        standing: b.standing || null,
        graduation,
        graduationLabel: yearOnly ? `${graduation.year} (year only)` : graduationLabel(graduation),
        yearOnly,
        hasResume: Boolean(resume),
        carries: { email: values.email || null, phone: values.phone || null, linkedin: values.linkedin || null, major: values.major || null },
        alum: match ? { id: match._id, name: match.name, archived: Boolean(match.archivedAt) } : null,
        selected: !isSelf && !yearOnly && graduatesBy(graduation, now),
      };
    })
  );
  res.status(200).json({ error: false, data: { people, standing: await standingStatus(now) } });
});

const upsertAlum = async (user, resume, who, session) => {
  const values = alumValues(user, resume);
  const existing = await matchAlum(user, resume);
  if (!existing) {
    const alum = await saveNewAlum(values, who, { source: 'graduate', session });
    return { alum, created: true };
  }
  if (existing.status === 'deceased') throw httpError(409, `Matches ${existing.name}, who is marked deceased. Fix that record first.`);
  const fill = Object.fromEntries(Object.entries(values).filter(([key]) => isBlank(existing[key])));
  const { alum, changes } = await saveAlumChanges(existing, fill, who, { source: 'graduate', session });
  if (!changes.length) await AlumniChange.create([{ alum: alum._id, action: 'graduated', source: 'graduate', ...who }], { session });
  if (!alum.archivedAt) return { alum, created: false };
  const restored = await Alumni.findOneAndUpdate({ _id: alum._id }, { $set: { archivedAt: null } }, { new: true, session });
  await AlumniChange.create([{ alum: alum._id, action: 'restored', source: 'graduate', ...who }], { session });
  return { alum: restored, created: false, restored: true };
};

const removeAccount = async (user, session) => {
  const resume = await Resume.findOneAndDelete({ owner: user._id }, { session });
  await EmailCode.deleteMany({ email: user.email }, { session });
  await Experience.deleteMany({ user: user._id }, { session });
  await Experience.updateMany({ bookmarkedBy: user._id }, { $pull: { bookmarkedBy: user._id } }, { session });
  await Star.deleteMany({ $or: [{ user: user._id }, { kind: 'brother', target: user._id }] }, { session });
  await Correction.deleteMany({ user: user._id }, { session });
  const deleted = await User.findOneAndDelete({ _id: user._id, role: { $in: ['brother', 'admin'] }, isActive: true }, { session });
  if (!deleted) throw httpError(409, 'Their account changed. Reload and try again.');
  return { resume, photoId: deleted.photo?.fileId || null };
};

const removeFiles = ({ resume, photoId }) => {
  if (resume?.fileId) deleteFile(resume.fileId).catch((error) => console.error('Could not remove graduate resume file:', error));
  if (photoId) discardPhoto(photoId);
};

const graduateOne = async (user, who) => {
  try {
    const outcome = await inTransaction(async (session) => {
      const resume = await Resume.findOne({ owner: user._id, isActive: true }).session(session).lean();
      const saved = await upsertAlum(user, resume, who, session);
      await handOffBigs(user, saved.alum, session);
      const files = await removeAccount(user, session);
      return { ...saved, files, email: contactEmails(user, resume)[0] || null, graduation: graduationOf(user, resume).graduation };
    });
    removeFiles(outcome.files);
    refreshAlumEmbedding(outcome.alum._id);
    return {
      id: user._id,
      name: fullName(user),
      alumId: outcome.alum._id,
      created: outcome.created,
      restored: Boolean(outcome.restored),
      email: outcome.email,
      graduation: outcome.graduation,
    };
  } catch (error) {
    if (!error.status) console.error(`Graduate ${user._id} error:`, error);
    return { id: user._id, name: fullName(user), error: error.status ? error.message : "Couldn't graduate them. Try again." };
  }
};

const roundLabel = (results, now = new Date()) => {
  const labels = [...new Set(results.map((r) => r.graduation).filter((g) => g?.term).sort((a, b) => graduationOrder(a) - graduationOrder(b)).map(graduationLabel))];
  const base = labels.length ? `${labels.join(' + ')} graduates` : `Graduates ${now.toLocaleString('en-US', { month: 'short', year: 'numeric' })}`;
  return base.slice(0, LABEL_MAX);
};

const emailPlan = (req, wanted) => {
  if (!wanted) return { send: false, reason: 'off' };
  if (!canSend()) return { send: false, reason: 'not_configured' };
  const origin = siteOrigin(req);
  return origin ? { send: true, origin } : { send: false, reason: 'no_site_url' };
};

const followUp = async (req, done, who) => {
  const alumni = await Alumni.find({ _id: { $in: done.map((r) => r.alumId) } }).select('firstName lastName email').lean();
  const { round, links } = await createRoundFor({ alumni, label: roundLabel(done), days: ROUND_DAYS, who });
  const tokenFor = new Map(links.map((l) => [String(l.alumId), l.token]));
  const plan = emailPlan(req, req.body.emailLinks !== false);
  const sent = new Set();
  if (plan.send) {
    done.filter((r) => r.email).forEach((r) => {
      sent.add(String(r.id));
      sendUpdateLink(r.email, r.name, `${plan.origin}/alumni-update#${tokenFor.get(String(r.alumId))}`).catch((error) =>
        console.error(`Could not email update link to graduate ${r.id}:`, error.message)
      );
    });
  }
  const csv = done.map((r) => {
    const [firstName, ...rest] = r.name.split(' ');
    return { firstName, lastName: rest.join(' '), email: r.email || '', token: tokenFor.get(String(r.alumId)) };
  });
  return { round: presentRound(round), links: csv, sent, email: { sent: sent.size, reason: plan.send ? null : plan.reason } };
};

const noRoundReason = (count, linksOn) => {
  if (!count) return null;
  return linksOn ? 'round_failed' : 'links_off';
};

const wantsStandingOnly = (body) => Array.isArray(body.ids) && !body.ids.length && body.advanceStanding === true;

const graduate = handle('Graduating brothers', async (req, res) => {
  if (req.body.advanceStanding !== undefined && typeof req.body.advanceStanding !== 'boolean') {
    return res.status(400).json({ error: true, message: 'Choose whether to advance standings.' });
  }
  const ids = wantsStandingOnly(req.body) ? [] : cleanIds(req.body.ids);
  if (!ids) return res.status(400).json({ error: true, message: 'Choose who is graduating.' });
  if (ids.includes(String(req.user.id))) return res.status(400).json({ error: true, message: "You can't graduate yourself." });

  const users = await User.find({ _id: { $in: ids }, role: { $in: ['brother', 'admin'] }, isActive: true });
  const graduatingAdmins = users.some((u) => u.role === 'admin');
  if (graduatingAdmins && !req.user.isOwner) return res.status(403).json({ error: true, message: OWNERS_ONLY });
  if (graduatingAdmins && !(await User.exists({ _id: { $nin: ids }, role: 'admin', isActive: true }))) {
    return res.status(400).json({ error: true, message: 'The chapter needs at least one active admin.' });
  }
  if (users.some(isActiveOwner) && !(await ownersRemainWithout(ids))) {
    return res.status(400).json({ error: true, message: NO_OWNER });
  }

  const who = await actor(req);
  const linksOn = await isEnabled('alumniUpdateLinks', req.user);
  const results = [];
  for (const user of users) results.push(await graduateOne(user, who));
  const done = results.filter((r) => !r.error);
  if (done.length) clearTreeCache();
  const followed = done.length && linksOn
    ? await followUp(req, done, who).catch((error) => {
        console.error('Graduation update round error:', error);
        return null;
      })
    : null;

  const standing = req.body.advanceStanding === false ? { advanced: 0, reason: 'off' } : await advanceStandings();

  const found = new Set(users.map((u) => String(u._id)));
  res.status(200).json({
    error: false,
    data: {
      graduated: done.length,
      failed: results.length - done.length,
      skipped: ids.filter((id) => !found.has(id)).length,
      results: results.map(({ graduation, ...r }) => ({ ...r, emailed: Boolean(followed?.sent.has(String(r.id))) })),
      round: followed?.round || null,
      links: followed?.links || [],
      email: followed ? followed.email : { sent: 0, reason: noRoundReason(done.length, linksOn) },
      standing,
    },
  });
});

module.exports = { crossoverPreview, crossOver, graduatePreview, graduate, pledgeTarget, roundLabel, advanceStandings };
