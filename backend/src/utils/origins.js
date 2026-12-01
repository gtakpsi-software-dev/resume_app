const normalize = (origin) => origin.trim().replace(/\/+$/, '');

const ORIGINS = [
  process.env.APP_URL || '',
  ...(process.env.CORS_ORIGINS || '').split(','),
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000']),
]
  .map(normalize)
  .filter(Boolean);

const escape = (text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

const PATTERNS = (process.env.CORS_ORIGIN_PATTERNS || '')
  .split(',')
  .map(normalize)
  .filter((pattern) => pattern.startsWith('https://') && pattern.includes('*'))
  .map((pattern) => new RegExp(`^${pattern.split('*').map(escape).join('[a-z0-9-]+')}$`));

const isAllowedOrigin = (origin) => Boolean(origin) && (ORIGINS.includes(origin) || PATTERNS.some((re) => re.test(origin)));

const corsOrigin = (origin, callback) => callback(null, !origin || isAllowedOrigin(origin));

const siteOrigin = (req) => {
  const configured = normalize(process.env.APP_URL || '');
  if (configured) return configured;
  const origin = req.get('origin');
  return isAllowedOrigin(origin) ? origin : null;
};

module.exports = { ORIGINS, corsOrigin, isAllowedOrigin, siteOrigin };
