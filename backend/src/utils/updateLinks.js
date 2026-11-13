const crypto = require('crypto');

const TOKEN_BYTES = 24;

const createToken = () => crypto.randomBytes(TOKEN_BYTES).toString('base64url');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const isTokenShaped = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(token);

module.exports = { createToken, hashToken, isTokenShaped };
