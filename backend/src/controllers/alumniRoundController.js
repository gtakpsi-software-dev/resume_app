const mongoose = require('mongoose');
const { Alumni, AlumniUpdateLink, AlumniSubmission, UpdateRound } = require('../models');
const { createToken, hashToken } = require('../utils/updateLinks');
const { actor, handle, inTransaction } = require('./alumniEditController');

const ROUND_DAYS = [7, 14, 30, 90];
const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_LIMIT = 50;

const roundStatus = (round) => {
  if (round.closedAt) return 'closed';
  if (round.expiresAt <= new Date()) return 'expired';
  return 'open';
};

const presentRound = (round, stats = {}) => ({
  id: round._id,
  label: round.label,
  status: roundStatus(round),
  expiresAt: round.expiresAt,
  createdAt: round.createdAt,
  createdByName: round.createdByName,
  links: round.linkCount,
  opened: stats.opened || 0,
  responses: stats.responses || 0,
  pending: stats.pending || 0,
});

const listRounds = handle('Loading update rounds', async (req, res) => {
  const rounds = await UpdateRound.find().sort({ createdAt: -1 }).limit(PAGE_LIMIT).lean();
  const ids = rounds.map((r) => r._id);
  const [links, pending] = await Promise.all([
    AlumniUpdateLink.aggregate([
      { $match: { round: { $in: ids } } },
      {
        $group: {
          _id: '$round',
          opened: { $sum: { $cond: [{ $ne: [{ $ifNull: ['$openedAt', null] }, null] }, 1, 0] } },
          responses: { $sum: '$submissions' },
        },
      },
    ]),
    AlumniSubmission.aggregate([
      { $match: { round: { $in: ids }, status: 'pending' } },
      { $group: { _id: '$round', pending: { $sum: 1 } } },
    ]),
  ]);
  const stats = new Map(links.map((l) => [String(l._id), { opened: l.opened, responses: l.responses }]));
  pending.forEach((p) => stats.set(String(p._id), { ...stats.get(String(p._id)), pending: p.pending }));
  res.status(200).json({ error: false, data: rounds.map((r) => presentRound(r, stats.get(String(r._id)))) });
});

const createRoundFor = async ({ alumni, label, days, who }) => {
  const expiresAt = new Date(Date.now() + days * DAY_MS);
  const minted = alumni.map((alum) => ({ alum, token: createToken() }));
  const round = await inTransaction(async (session) => {
    const [created] = await UpdateRound.create(
      [{ label, expiresAt, createdBy: who.by, createdByName: who.byName, linkCount: minted.length }],
      { session }
    );
    await AlumniUpdateLink.insertMany(
      minted.map(({ alum, token }) => ({
        label,
        tokenHash: hashToken(token),
        expiresAt,
        createdBy: who.by,
        createdByName: who.byName,
        alum: alum._id,
        round: created._id,
      })),
      { session }
    );
    return created;
  });
  return {
    round,
    links: minted.map(({ alum, token }) => ({ alumId: alum._id, firstName: alum.firstName, lastName: alum.lastName, email: alum.email, token })),
  };
};

const createRound = handle('Starting update round', async (req, res) => {
  const label = typeof req.body.label === 'string' ? req.body.label.trim().slice(0, 80) : '';
  const days = Number(req.body.days);
  if (!label) return res.status(400).json({ error: true, message: 'Give the round a name, like "Spring 2027 check-in".' });
  if (!ROUND_DAYS.includes(days)) return res.status(400).json({ error: true, message: 'Choose how long the links stay open.' });

  const alumni = await Alumni.find({ archivedAt: null, status: { $ne: 'deceased' }, email: { $nin: [null, ''] } })
    .select('firstName lastName email')
    .sort({ lastName: 1, firstName: 1 })
    .lean();
  if (!alumni.length) return res.status(400).json({ error: true, message: 'No alumni in the directory have an email yet.' });

  const { round, links } = await createRoundFor({ alumni, label, days, who: await actor(req) });
  res.status(201).json({
    error: false,
    data: { round: presentRound(round), links: links.map(({ alumId, ...link }) => link) },
  });
});

const closeRound = handle('Closing update round', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Round not found.' });
  const now = new Date();
  const round = await inTransaction(async (session) => {
    const closed = await UpdateRound.findOneAndUpdate(
      { _id: req.params.id, closedAt: null },
      { $set: { closedAt: now } },
      { new: true, session }
    );
    if (closed) await AlumniUpdateLink.updateMany({ round: closed._id, revokedAt: null }, { $set: { revokedAt: now } }, { session });
    return closed;
  });
  if (!round) return res.status(404).json({ error: true, message: 'Round not found or already closed.' });
  res.status(200).json({ error: false, data: presentRound(round) });
});

module.exports = { listRounds, createRound, closeRound, createRoundFor, presentRound };
