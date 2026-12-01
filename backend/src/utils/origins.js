const normalize = (origin) => origin.trim().replace(/\/+$/, '');

const ORIGINS = [
  process.env.APP_URL || '',
  ...(process.env.CORS_ORIGINS || '').split(','),
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000']),
]
  .map(normalize)
  .filter(Boolean);

const siteOrigin = (req) => {
  const configured = normalize(process.env.APP_URL || '');
  if (configured) return configured;
  const origin = req.get('origin');
  return origin && ORIGINS.includes(origin) ? origin : null;
};

module.exports = { ORIGINS, siteOrigin };
