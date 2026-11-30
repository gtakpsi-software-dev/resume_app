const mongoose = require('mongoose');
const { User } = require('../models');
const { savePhoto, discardPhoto, streamPhoto } = require('../utils/photoStore');
const { photoUrl, validSignature, secondsLeft } = require('../utils/photoUrl');
const { imageType } = require('../middleware/imageUpload');

const RACE = 'Your photo changed in another tab. Refresh the page and try again.';

const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error(`${label} error:`, error);
    if (!res.headersSent) res.status(500).json({ error: true, message: `Error ${label.toLowerCase()}.` });
  }
};

const unsetPhoto = async (userId) => {
  const before = await User.findOneAndUpdate(
    { _id: userId, 'photo.fileId': { $exists: true } },
    { $unset: { photo: 1 } },
    { projection: { photo: 1 } }
  );
  if (before) await discardPhoto(before.photo.fileId);
  return Boolean(before);
};

const uploadPhoto = handle('Saving photo', async (req, res) => {
  const type = req.file && imageType(req.file.buffer);
  if (!type) return res.status(400).json({ error: true, message: 'Choose a JPEG, PNG, or WebP photo.' });

  const current = await User.findById(req.user.id).select('photo').lean();
  const oldId = current?.photo?.fileId;
  const fileId = await savePhoto(req.file.buffer, type);
  const saved = await User.findOneAndUpdate(
    { _id: req.user.id, 'photo.fileId': oldId || { $exists: false } },
    { $set: { photo: { fileId, contentType: type, updatedAt: new Date() } } },
    { new: true, projection: { photo: 1 } }
  );
  if (!saved) {
    await discardPhoto(fileId);
    return res.status(409).json({ error: true, message: RACE });
  }
  if (oldId) await discardPhoto(oldId);
  res.status(200).json({ error: false, data: { photoUrl: photoUrl(saved) } });
});

const removeOwnPhoto = handle('Removing photo', async (req, res) => {
  if (!(await unsetPhoto(req.user.id))) return res.status(404).json({ error: true, message: "You don't have a photo." });
  res.status(200).json({ error: false, data: { photoUrl: null } });
});

const removeUserPhoto = handle('Removing photo', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Person not found.' });
  if (!(await unsetPhoto(req.params.id))) return res.status(404).json({ error: true, message: "They don't have a photo." });
  res.status(200).json({ error: false });
});

const servePhoto = handle('Loading photo', async (req, res) => {
  const { fileId } = req.params;
  const { exp, sig } = req.query;
  if (!mongoose.isObjectIdOrHexString(fileId)) return res.status(404).end();
  if (!validSignature(fileId, exp, sig) || secondsLeft(exp) <= 0) return res.status(403).end();

  const owner = await User.findOne({ 'photo.fileId': new mongoose.Types.ObjectId(fileId), isActive: true })
    .select('photo')
    .lean();
  if (!owner) return res.status(404).end();

  res.set({
    'Content-Type': owner.photo.contentType,
    'Cache-Control': `private, max-age=${secondsLeft(exp)}, immutable`,
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  if (!(await streamPhoto(fileId, res)) && !res.headersSent) res.status(404).end();
});

module.exports = { uploadPhoto, removeOwnPhoto, removeUserPhoto, servePhoto };
