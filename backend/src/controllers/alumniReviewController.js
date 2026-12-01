const mongoose = require('mongoose');
const { Alumni, AlumniUpdateLink, AlumniSubmission } = require('../models');
const { cleanFields, PUBLIC_FIELDS } = require('../utils/alumniEdit');
const { createToken, hashToken } = require('../utils/updateLinks');
const { editable, actor, handle, httpError, inTransaction, saveNewAlum, saveAlumChanges } = require('./alumniEditController');
const { refreshAlumEmbedding } = require('../utils/alumniEmbedding');

const LINK_DAYS = [7, 14, 30, 90];
const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_LIMIT = 200;
const STATUSES = ['pending', 'approved', 'rejected'];
const REQUIRED_FOR_NEW = ['firstName', 'lastName', 'email'];
const ALREADY_REVIEWED = 'This update was already reviewed.';
const ALREADY_REVIEWED_CODE = 'already_reviewed';
const alreadyReviewed = (res) => res.status(409).json({ error: true, code: ALREADY_REVIEWED_CODE, message: ALREADY_REVIEWED });
const notReviewable = async (res, id) =>
  (await AlumniSubmission.exists({ _id: id }))
    ? alreadyReviewed(res)
    : res.status(404).json({ error: true, message: 'Update not found.' });

const linkStatus = (link) => {
  if (link.revokedAt) return 'revoked';
  if (link.expiresAt <= new Date()) return 'expired';
  return 'active';
};

const presentLink = (link, pending = 0) => ({
  id: link._id,
  label: link.label,
  status: linkStatus(link),
  expiresAt: link.expiresAt,
  createdAt: link.createdAt,
  createdByName: link.createdByName,
  submissions: link.submissions,
  pending,
});

const listLinks = handle('Loading links', async (req, res) => {
  const links = await AlumniUpdateLink.find({ round: null }).sort({ createdAt: -1 }).limit(PAGE_LIMIT).lean();
  const counts = await AlumniSubmission.aggregate([
    { $match: { status: 'pending', link: { $in: links.map((l) => l._id) } } },
    { $group: { _id: '$link', count: { $sum: 1 } } },
  ]);
  const pending = new Map(counts.map((c) => [String(c._id), c.count]));
  res.status(200).json({ error: false, data: links.map((link) => presentLink(link, pending.get(String(link._id)))) });
});

const createLink = handle('Creating link', async (req, res) => {
  const label = typeof req.body.label === 'string' ? req.body.label.trim().slice(0, 80) : '';
  const days = Number(req.body.days);
  if (!label) return res.status(400).json({ error: true, message: 'Give the link a name, like "Spring 2027 update".' });
  if (!LINK_DAYS.includes(days)) return res.status(400).json({ error: true, message: 'Choose how long the link stays open.' });

  const token = createToken();
  const who = await actor(req);
  const link = await AlumniUpdateLink.create({
    label,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + days * DAY_MS),
    createdBy: who.by,
    createdByName: who.byName,
  });
  res.status(201).json({ error: false, data: { link: presentLink(link), token } });
});

const revokeLink = handle('Closing link', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Link not found.' });
  const link = await AlumniUpdateLink.findOneAndUpdate(
    { _id: req.params.id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
  if (!link) return res.status(404).json({ error: true, message: 'Link not found or already closed.' });
  res.status(200).json({ error: false, data: presentLink(link) });
});

const matchesFor = async (submissions, links) => {
  const emails = submissions.map((s) => s.data.email).filter(Boolean);
  const names = submissions.map((s) => `${s.data.firstName} ${s.data.lastName}`);
  const personalIds = [...links.values()].map((l) => l.alum).filter(Boolean);
  const [byEmail, byName, personal] = await Promise.all([
    Alumni.find({ email: { $in: emails }, archivedAt: null }).lean(),
    Alumni.find({ name: { $in: names }, archivedAt: null }).collation({ locale: 'en', strength: 2 }).lean(),
    Alumni.find({ _id: { $in: personalIds }, archivedAt: null }).lean(),
  ]);
  return { byEmail, byName, personal: new Map(personal.map((a) => [String(a._id), a])) };
};

const findMatch = (submission, link, { byEmail, personal }) => {
  const owner = link?.alum && personal.get(String(link.alum));
  if (owner) return { by: 'link', alum: owner };
  const emailMatch = byEmail.find((a) => submission.data.email && a.email === submission.data.email);
  return emailMatch ? { by: 'email', alum: emailMatch } : null;
};

const presentSubmission = (submission, matches, links, reviewed) => {
  const link = links.get(String(submission.link));
  const match = findMatch(submission, link, matches);
  const name = `${submission.data.firstName} ${submission.data.lastName}`.toLowerCase();
  const nameMatches = match?.by === 'link'
    ? []
    : matches.byName.filter((a) => a.name.toLowerCase() === name && String(a._id) !== String(match?.alum._id));
  return {
    id: submission._id,
    status: submission.status,
    data: submission.data,
    basedOn: submission.basedOn || null,
    message: submission.message || null,
    linkLabel: link?.label || null,
    personal: Boolean(link?.alum),
    createdAt: submission.createdAt,
    reviewedByName: submission.reviewedByName || null,
    reviewedAt: submission.reviewedAt || null,
    match: match ? { by: match.by, alum: editable(match.alum) } : null,
    candidates: nameMatches.map(editable),
    alum: reviewed.get(String(submission.alum)) || null,
  };
};

const listSubmissions = handle('Loading submissions', async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : 'pending';
  const submissions = await AlumniSubmission.find({ status })
    .sort({ createdAt: status === 'pending' ? 1 : -1 })
    .limit(PAGE_LIMIT)
    .lean();
  const linkDocs = await AlumniUpdateLink.find({ _id: { $in: submissions.map((s) => s.link) } }).select('label alum').lean();
  const links = new Map(linkDocs.map((l) => [String(l._id), l]));
  const reviewedIds = submissions.map((s) => s.alum).filter(Boolean);
  const reviewedAlumni = await Alumni.find({ _id: { $in: reviewedIds } }).select('name').lean();
  const reviewed = new Map(reviewedAlumni.map((a) => [String(a._id), { id: a._id, name: a.name }]));
  const matches = status === 'pending' ? await matchesFor(submissions, links) : { byEmail: [], byName: [], personal: new Map() };
  const counts = Object.fromEntries(
    await Promise.all(STATUSES.map(async (s) => [s, await AlumniSubmission.countDocuments({ status: s })]))
  );
  res.status(200).json({
    error: false,
    counts,
    data: submissions.map((s) => presentSubmission(s, matches, links, reviewed)),
  });
});

const claimUpdate = (who, status) => ({
  $set: { status, reviewedBy: who.by, reviewedByName: who.byName, reviewedAt: new Date() },
});

const approveSubmission = handle('Approving update', async (req, res) => {
  const fields = Array.isArray(req.body.fields) ? req.body.fields.filter((f) => PUBLIC_FIELDS.includes(f)) : [];
  const target = req.body.alumId;
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ error: true, message: 'Update not found.' });
  }
  if (target !== 'new' && !mongoose.isObjectIdOrHexString(target)) {
    return res.status(400).json({ error: true, message: 'Choose which alum this update is for.' });
  }

  const who = await actor(req);
  const result = await inTransaction(async (session) => {
    const submission = await AlumniSubmission.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      claimUpdate(who, 'approved'),
      { new: true, session }
    );
    if (!submission) throw Object.assign(httpError(409, ALREADY_REVIEWED), { code: ALREADY_REVIEWED_CODE });

    const picked = Object.fromEntries(fields.map((key) => [key, submission.data[key]]));
    let alumId;
    if (target === 'new') {
      const required = Object.fromEntries(REQUIRED_FOR_NEW.map((key) => [key, submission.data[key]]));
      const { values, problems } = cleanFields({ ...required, ...picked }, [...new Set([...REQUIRED_FOR_NEW, ...fields])]);
      if (problems.length) throw httpError(400, problems.join(' '));
      alumId = (await saveNewAlum(values, who, { source: 'form', session }))._id;
    } else {
      const alum = await Alumni.findOne({ _id: target, archivedAt: null }).session(session);
      if (!alum) throw httpError(404, 'That alum no longer exists or was archived.');
      const { values, problems } = cleanFields(picked, fields, alum);
      if (problems.length) throw httpError(400, problems.join(' '));
      await saveAlumChanges(alum, values, who, { source: 'form', session });
      alumId = alum._id;
    }

    await AlumniSubmission.updateOne({ _id: submission._id }, { $set: { alum: alumId } }, { session });
    return { id: submission._id, alum: alumId };
  }).catch((error) => {
    if (error.code === ALREADY_REVIEWED_CODE) return null;
    throw error;
  });

  if (!result) return notReviewable(res, req.params.id);
  refreshAlumEmbedding(result.alum);
  res.status(200).json({ error: false, data: result });
});

const rejectSubmission = handle('Rejecting update', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Update not found.' });
  const who = await actor(req);
  const submission = await AlumniSubmission.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    claimUpdate(who, 'rejected'),
    { new: true }
  );
  if (!submission) return notReviewable(res, req.params.id);
  res.status(200).json({ error: false, data: { id: submission._id } });
});

const rejectLinkPending = handle('Rejecting responses', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Link not found.' });
  const who = await actor(req);
  const result = await AlumniSubmission.updateMany({ link: req.params.id, status: 'pending' }, claimUpdate(who, 'rejected'));
  res.status(200).json({ error: false, data: { rejected: result.modifiedCount } });
});

module.exports = { listLinks, createLink, revokeLink, listSubmissions, approveSubmission, rejectSubmission, rejectLinkPending };
