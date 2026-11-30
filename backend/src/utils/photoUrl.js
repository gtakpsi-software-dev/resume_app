const crypto = require('crypto');

const LIFETIME_SECONDS = 6 * 60 * 60;
const HOUR_SECONDS = 60 * 60;

let key;
const signingKey = () => {
  key ||= crypto.createHmac('sha256', process.env.JWT_SECRET).update('photo-url').digest();
  return key;
};

const sign = (fileId, exp) => crypto.createHmac('sha256', signingKey()).update(`${fileId}.${exp}`).digest('base64url');

const expiry = () => Math.ceil((Date.now() / 1000 + LIFETIME_SECONDS) / HOUR_SECONDS) * HOUR_SECONDS;

const photoUrl = (user) => {
  const fileId = user?.photo?.fileId;
  if (!fileId) return null;
  const exp = expiry();
  return `/photos/${fileId}?exp=${exp}&sig=${sign(String(fileId), exp)}`;
};

const validSignature = (fileId, exp, sig) => {
  if (!/^\d{1,12}$/.test(String(exp)) || typeof sig !== 'string') return false;
  const expected = Buffer.from(sign(fileId, Number(exp)));
  const given = Buffer.from(sig);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};

const secondsLeft = (exp) => Number(exp) - Math.floor(Date.now() / 1000);

module.exports = { photoUrl, validSignature, secondsLeft };
